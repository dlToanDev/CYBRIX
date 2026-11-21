export type UserActor = {
  kind: 'user';
  id: string;
  username: string;
  role: string;
  permissions: Set<string>;
  sessionId: string;
  csrfTokenHash: string;
};

export type ServiceActor = { kind: 'service'; id: string; name: string; scopes: Set<string> };

export type Actor = UserActor | ServiceActor;

declare module 'express-serve-static-core' {
  interface Request {
    actor?: Actor;
  }
}
