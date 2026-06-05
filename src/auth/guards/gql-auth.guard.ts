import { ExecutionContext, Injectable } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class GqlAuthGuard extends AuthGuard('jwt') {
  getRequest(context: ExecutionContext) {
    const ctx = GqlExecutionContext.create(context);
    const gqlCtx = ctx.getContext<{ req?: Request; connectionParams?: Record<string, string> }>();
    // HTTP queries/mutations: request is on gqlCtx.req
    if (gqlCtx.req) return gqlCtx.req;
    // Subscriptions (graphql-ws): token comes from connectionParams.
    // Build a fake request from connectionParams so passport can extract the JWT
    // and attach the validated user. Store it on gqlCtx.req so @CurrentUser()
    // can find the user via ctx.getContext().req.user.
    const authorization = gqlCtx.connectionParams?.Authorization
      ?? gqlCtx.connectionParams?.authorization;
    const fakeReq = { headers: { authorization } } as unknown as Request;
    gqlCtx.req = fakeReq;
    return fakeReq;
  }
}
