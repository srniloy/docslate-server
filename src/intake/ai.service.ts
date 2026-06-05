import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import { UrgencyLevel } from '@prisma/client';
import { SubmitIntakeFormInput } from './dto/submit-intake.input';

const DISCLAIMER =
  'This assessment is not a clinical diagnosis and is intended for informational purposes only. ' +
  'Please consult a qualified healthcare professional for proper evaluation and treatment. ' +
  'In a medical emergency, call emergency services (911) immediately.';

interface AiAnalysisResult {
  urgencyLevel: UrgencyLevel;
  recommendedNextSteps: string[];
  aiSummary: string;
  disclaimer: string;
}

// Models tried in order — moves to the next on rate-limit or error
const FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-3-flash',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash-lite',
  'gemma-3-12b',
  'gemma-3-27b',
];

const SYSTEM_PROMPT = `You are a medical triage assistant for DocSlate, a healthcare platform.
Your job is to analyze patient-reported symptoms and classify urgency so patients know how quickly to seek care.

CRITICAL RULES:
- You are NOT making a clinical diagnosis.
- Always recommend professional consultation.
- Respond ONLY with valid JSON — no markdown, no explanation outside the JSON.

Urgency definitions:
- EMERGENCY: Potentially life-threatening (chest pain, difficulty breathing, signs of stroke, severe allergic reaction, major trauma).
- HIGH: Serious symptoms requiring same-day medical attention (high fever, severe uncontrolled pain, signs of infection, etc.).
- MODERATE: Symptoms that need a doctor within 1–2 days but are not immediately dangerous.
- LOW: Mild or self-limiting symptoms manageable at home; routine follow-up if persistent.`;

const buildUserPrompt = (input: SubmitIntakeFormInput): string => {
  const symptoms = input.symptoms.join(', ');
  const history = input.medicalHistory?.join(', ') || 'None reported';

  return `Patient intake data:
- Main symptoms: ${symptoms}
- Additional symptom details: ${input.symptomsText || 'None'}
- Duration: ${input.duration}
- Severity (1–10 scale): ${input.severity}
- Relevant medical history: ${history}
- Additional history notes: ${input.medicalHistoryText || 'None'}

Respond with ONLY this JSON structure:
{
  "urgencyLevel": "LOW" | "MODERATE" | "HIGH" | "EMERGENCY",
  "recommendedNextSteps": ["<step 1>", "<step 2>", "<step 3>", "<step 4>"],
  "aiSummary": "<2–3 sentence plain-language summary of the assessment>"
}`;
};

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly client: GoogleGenAI | null;

  constructor(private config: ConfigService) {
    const apiKey = this.config.get<string>('GEMINI_API_KEY');
    this.client = apiKey ? new GoogleGenAI({ apiKey }) : null;
    if (!this.client) {
      this.logger.warn('GEMINI_API_KEY not set — AI analysis will use fallback heuristic');
    }
  }

  async analyzeIntake(input: SubmitIntakeFormInput): Promise<AiAnalysisResult> {
    if (this.client) {
      try {
        return await this.callGemini(input);
      } catch (err) {
        this.logger.error('All Gemini models failed, falling back to heuristic', err);
      }
    }
    return this.heuristicFallback(input);
  }

  // ─── Gemini API with model fallback chain ──────────────────────────────────

  private async callGemini(input: SubmitIntakeFormInput): Promise<AiAnalysisResult> {
    let lastError: unknown;
    for (const model of FALLBACK_MODELS) {
      try {
        return await this.callModel(model, input);
      } catch (err) {
        this.logger.warn(`Model "${model}" failed, trying next in chain`, (err as Error).message);
        lastError = err;
      }
    }
    throw lastError;
  }

  private async callModel(model: string, input: SubmitIntakeFormInput): Promise<AiAnalysisResult> {
    const response = await this.client!.models.generateContent({
      model,
      contents: [{ role: 'user', parts: [{ text: buildUserPrompt(input) }] }],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        maxOutputTokens: 512,
      },
    });

    const text = response.text?.trim() ?? null;
    if (!text) throw new ServiceUnavailableException('Empty AI response');

    // Strip any accidental markdown code fences
    const json = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
    const parsed = JSON.parse(json) as {
      urgencyLevel: string;
      recommendedNextSteps: string[];
      aiSummary: string;
    };

    const level = this.parseUrgencyLevel(parsed.urgencyLevel);
    this.logger.log(`Intake analyzed by model "${model}", urgency: ${level}`);

    return {
      urgencyLevel: level,
      recommendedNextSteps: parsed.recommendedNextSteps ?? [],
      aiSummary: parsed.aiSummary ?? '',
      disclaimer: DISCLAIMER,
    };
  }

  private parseUrgencyLevel(raw: string): UrgencyLevel {
    const map: Record<string, UrgencyLevel> = {
      LOW: UrgencyLevel.LOW,
      MODERATE: UrgencyLevel.MODERATE,
      HIGH: UrgencyLevel.HIGH,
      EMERGENCY: UrgencyLevel.EMERGENCY,
    };
    return map[raw?.toUpperCase()] ?? UrgencyLevel.MODERATE;
  }

  // ─── Local heuristic (used when all Gemini models are unavailable) ─────────

  private heuristicFallback(input: SubmitIntakeFormInput): AiAnalysisResult {
    const EMERGENCY_SYMPTOMS = new Set([
      'Chest pain',
      'Shortness of breath',
    ]);
    const HIGH_SYMPTOMS = new Set(['Fever', 'Dizziness', 'Vision changes']);

    const hasEmergency = input.symptoms.some((s) => EMERGENCY_SYMPTOMS.has(s));
    const hasHigh = input.symptoms.some((s) => HIGH_SYMPTOMS.has(s));

    let urgencyLevel: UrgencyLevel;
    let recommendedNextSteps: string[];
    let aiSummary: string;

    if (input.severity >= 9 || hasEmergency) {
      urgencyLevel = UrgencyLevel.EMERGENCY;
      recommendedNextSteps = [
        'Call emergency services (911) or go to the nearest emergency room immediately.',
        'Do not drive yourself — ask someone to take you or call an ambulance.',
        'If experiencing chest pain or difficulty breathing, call 911 right now.',
        'Stay calm, sit or lie down, and keep someone with you until help arrives.',
      ];
      aiSummary =
        'The reported symptoms indicate a potentially life-threatening emergency. Immediate medical attention is required. Do not delay seeking emergency care.';
    } else if (input.severity >= 7 || hasHigh) {
      urgencyLevel = UrgencyLevel.HIGH;
      recommendedNextSteps = [
        'Seek medical attention today — visit an urgent care center or contact your doctor.',
        'Monitor your symptoms closely; go to the ER if they worsen rapidly.',
        'Avoid strenuous activity and rest until evaluated by a clinician.',
        'Keep a record of any new symptoms or changes in severity.',
      ];
      aiSummary =
        'The reported symptoms are concerning and warrant prompt medical evaluation today. While not an immediate emergency, delaying care is not advised.';
    } else if (
      input.severity >= 4 ||
      ['4–7 days', '1–2 weeks', 'More than 2 weeks'].includes(input.duration)
    ) {
      urgencyLevel = UrgencyLevel.MODERATE;
      recommendedNextSteps = [
        'Schedule an appointment with your doctor within the next 1–2 days.',
        'Monitor your symptoms and note any changes over time.',
        'Stay hydrated, rest, and avoid activities that worsen symptoms.',
        'If symptoms worsen significantly before your appointment, seek care sooner.',
      ];
      aiSummary =
        'Your symptoms suggest a moderate concern that should be evaluated by a healthcare professional within the next day or two. Monitor for any worsening.';
    } else {
      urgencyLevel = UrgencyLevel.LOW;
      recommendedNextSteps = [
        'Your symptoms appear mild — continue monitoring at home.',
        'Schedule a routine doctor visit if symptoms persist beyond 5–7 days.',
        'Rest, stay well hydrated, and maintain a balanced diet.',
        'Use over-the-counter remedies appropriate for your symptoms as needed.',
      ];
      aiSummary =
        'Your reported symptoms appear mild and are likely manageable at home. Continue to monitor and seek care if symptoms persist or worsen.';
    }

    return { urgencyLevel, recommendedNextSteps, aiSummary, disclaimer: DISCLAIMER };
  }
}
