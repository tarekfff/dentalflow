import request from 'supertest';
import type {
  AuthResponse,
  CreatedInvitationDto,
  InvitationDto,
  MemberDto,
} from '@dentalflow/validation';
import { createTestApp, resetDatabase, TestApp } from './utils/test-app';

describe('Accounts (e2e)', () => {
  let t: TestApp;
  const http = () => request(t.app.getHttpServer());

  async function signUp(clinicName: string, email: string) {
    const res = await http()
      .post('/auth/signup')
      .send({
        clinicName,
        name: `Owner of ${clinicName}`,
        email,
        password: 'password123',
      })
      .expect(201);
    return res.body as AuthResponse;
  }

  async function invite(owner: AuthResponse, email: string, role: string) {
    const res = await http()
      .post('/invitations')
      .auth(owner.accessToken, { type: 'bearer' })
      .send({ email, role })
      .expect(201);
    return res.body as CreatedInvitationDto;
  }

  beforeAll(async () => {
    t = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(t.prisma);
    t.mail.sent.length = 0;
  });

  afterAll(async () => {
    await t.app.close();
  });

  describe('sign up and login', () => {
    it('sign up creates a clinic and its owner', async () => {
      const res = await signUp(
        'Cabinet Dentaire El Djazair',
        'Owner@Example.com',
      );

      expect(res.accessToken).toEqual(expect.any(String));
      expect(res.user).toMatchObject({
        email: 'owner@example.com',
        role: 'OWNER',
        organization: {
          name: 'Cabinet Dentaire El Djazair',
          slug: 'cabinet-dentaire-el-djazair',
          timezone: 'Africa/Algiers',
        },
      });
      const stored = await t.prisma.user.findUniqueOrThrow({
        where: { email: 'owner@example.com' },
      });
      expect(stored.passwordHash).not.toContain('password123');
    });

    it('gives a second clinic with the same name its own slug', async () => {
      await signUp('Smile', 'a@example.com');
      const second = await signUp('Smile', 'b@example.com');
      expect(second.user.organization.slug).toMatch(/^smile-[0-9a-f]{6}$/);
    });

    it('rejects a duplicate email and invalid input', async () => {
      await signUp('Clinic A', 'dup@example.com');
      await http()
        .post('/auth/signup')
        .send({
          clinicName: 'Clinic B',
          name: 'X',
          email: 'DUP@example.com',
          password: 'password123',
        })
        .expect(409);
      const bad = await http()
        .post('/auth/signup')
        .send({
          clinicName: '',
          name: 'X',
          email: 'not-an-email',
          password: 'short',
        })
        .expect(400);
      expect(
        bad.body.errors.map((e: { path: string }) => e.path).sort(),
      ).toEqual(['clinicName', 'email', 'password']);
    });

    it('logs in with the right password only', async () => {
      await signUp('Clinic A', 'login@example.com');
      const ok = await http()
        .post('/auth/login')
        .send({ email: 'LOGIN@example.com', password: 'password123' })
        .expect(200);
      expect(ok.body.user.role).toBe('OWNER');

      await http()
        .post('/auth/login')
        .send({ email: 'login@example.com', password: 'wrong-password' })
        .expect(401);
      await http()
        .post('/auth/login')
        .send({ email: 'nobody@example.com', password: 'password123' })
        .expect(401);
    });

    it('requires a valid token on protected routes', async () => {
      await http().get('/auth/me').expect(401);
      await http()
        .get('/auth/me')
        .auth('garbage', { type: 'bearer' })
        .expect(401);

      const owner = await signUp('Clinic A', 'me@example.com');
      const me = await http()
        .get('/auth/me')
        .auth(owner.accessToken, { type: 'bearer' })
        .expect(200);
      expect(me.body.email).toBe('me@example.com');
    });
  });

  describe('invitations and roles', () => {
    it('owner invites a receptionist who accepts and logs in', async () => {
      const owner = await signUp('Clinic A', 'owner@a.dz');
      const inv = await invite(owner, 'Reception@a.dz', 'RECEPTIONIST');

      expect(inv).toMatchObject({
        email: 'reception@a.dz',
        role: 'RECEPTIONIST',
        status: 'pending',
      });
      expect(t.mail.sent).toHaveLength(1);
      expect(t.mail.sent[0].to).toBe('reception@a.dz');
      // The link comes from APP_URL, the same one in the email and on screen.
      const appUrl = process.env.APP_URL ?? 'http://localhost:3000';
      expect(inv.link).toBe(`${appUrl}/invite/${inv.token}`);
      expect(t.mail.sent[0].text).toContain(inv.link);

      const preview = await http()
        .get('/invitations/preview')
        .query({ token: inv.token })
        .expect(200);
      expect(preview.body).toEqual({
        email: 'reception@a.dz',
        role: 'RECEPTIONIST',
        organizationName: 'Clinic A',
        hasAccount: false,
        dentistName: null,
      });

      const accepted = await http()
        .post('/invitations/accept')
        .send({ token: inv.token, name: 'Amina', password: 'password456' })
        .expect(200);
      expect(accepted.body.user).toMatchObject({
        email: 'reception@a.dz',
        role: 'RECEPTIONIST',
        organization: { id: owner.user.organization.id },
      });

      // Used once only.
      await http()
        .post('/invitations/accept')
        .send({ token: inv.token, name: 'Amina', password: 'password456' })
        .expect(410);

      const members = await http()
        .get('/organization/members')
        .auth(owner.accessToken, { type: 'bearer' })
        .expect(200);
      expect((members.body as MemberDto[]).map((m) => m.role)).toEqual([
        'OWNER',
        'RECEPTIONIST',
      ]);

      await http()
        .post('/auth/login')
        .send({ email: 'reception@a.dz', password: 'password456' })
        .expect(200);
    });

    it('only owners can invite or see invitations', async () => {
      const owner = await signUp('Clinic A', 'owner@a.dz');
      const inv = await invite(owner, 'dentist@a.dz', 'DENTIST');
      const dentist = await http()
        .post('/invitations/accept')
        .send({ token: inv.token, name: 'Dr Karim', password: 'password456' })
        .expect(200);
      const token = (dentist.body as AuthResponse).accessToken;

      await http()
        .post('/invitations')
        .auth(token, { type: 'bearer' })
        .send({ email: 'x@a.dz', role: 'RECEPTIONIST' })
        .expect(403);
      await http()
        .get('/invitations')
        .auth(token, { type: 'bearer' })
        .expect(403);
      // Any member can see their own clinic.
      await http()
        .get('/organization')
        .auth(token, { type: 'bearer' })
        .expect(200);
    });

    it('cannot invite an owner or an existing member', async () => {
      const owner = await signUp('Clinic A', 'owner@a.dz');
      await http()
        .post('/invitations')
        .auth(owner.accessToken, { type: 'bearer' })
        .send({ email: 'x@a.dz', role: 'OWNER' })
        .expect(400);
      await http()
        .post('/invitations')
        .auth(owner.accessToken, { type: 'bearer' })
        .send({ email: 'owner@a.dz', role: 'DENTIST' })
        .expect(409);
    });

    it('an existing user joins a second clinic with their own password', async () => {
      const ownerA = await signUp('Clinic A', 'owner@a.dz');
      await signUp('Clinic B', 'owner@b.dz');
      const ownerBLogin = await http()
        .post('/auth/login')
        .send({ email: 'owner@b.dz', password: 'password123' })
        .expect(200);
      expect(ownerBLogin.body.user.organization.name).toBe('Clinic B');

      const inv = await invite(ownerA, 'owner@b.dz', 'DENTIST');
      const preview = await http()
        .get('/invitations/preview')
        .query({ token: inv.token })
        .expect(200);
      expect(preview.body.hasAccount).toBe(true);

      await http()
        .post('/invitations/accept')
        .send({ token: inv.token, password: 'wrong-password' })
        .expect(401);
      await http()
        .post('/invitations/accept')
        .send({ token: inv.token, password: 'password123' })
        .expect(200);

      const intoA = await http()
        .post('/auth/login')
        .send({
          email: 'owner@b.dz',
          password: 'password123',
          organizationSlug: ownerA.user.organization.slug,
        })
        .expect(200);
      expect(intoA.body.user).toMatchObject({
        role: 'DENTIST',
        organization: { name: 'Clinic A' },
      });
    });

    it('a new invite replaces the pending one, and revoked invites stop working', async () => {
      const owner = await signUp('Clinic A', 'owner@a.dz');
      const first = await invite(owner, 'r@a.dz', 'RECEPTIONIST');
      const second = await invite(owner, 'r@a.dz', 'RECEPTIONIST');

      const list = await http()
        .get('/invitations')
        .auth(owner.accessToken, { type: 'bearer' })
        .expect(200);
      const statuses = Object.fromEntries(
        (list.body as InvitationDto[]).map((i) => [i.id, i.status]),
      );
      expect(statuses).toEqual({
        [first.id]: 'revoked',
        [second.id]: 'pending',
      });

      await http()
        .get('/invitations/preview')
        .query({ token: first.token })
        .expect(410);
      await http()
        .delete(`/invitations/${second.id}`)
        .auth(owner.accessToken, { type: 'bearer' })
        .expect(204);
      await http()
        .post('/invitations/accept')
        .send({ token: second.token, name: 'R', password: 'password456' })
        .expect(410);
    });

    it('rejects an expired invitation', async () => {
      const owner = await signUp('Clinic A', 'owner@a.dz');
      const inv = await invite(owner, 'late@a.dz', 'DENTIST');
      await t.prisma.invitation.update({
        where: { id: inv.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      await http()
        .post('/invitations/accept')
        .send({ token: inv.token, name: 'Late', password: 'password456' })
        .expect(410);
    });

    it('a removed member loses access at once', async () => {
      const owner = await signUp('Clinic A', 'owner@a.dz');
      const inv = await invite(owner, 'gone@a.dz', 'RECEPTIONIST');
      const member = await http()
        .post('/invitations/accept')
        .send({ token: inv.token, name: 'Gone', password: 'password456' })
        .expect(200);
      const token = (member.body as AuthResponse).accessToken;
      await http().get('/auth/me').auth(token, { type: 'bearer' }).expect(200);

      await t.prisma.membership.deleteMany({
        where: { user: { email: 'gone@a.dz' } },
      });
      await http().get('/auth/me').auth(token, { type: 'bearer' }).expect(401);
    });
  });

  describe('clinic isolation', () => {
    it("one clinic can't read or change another clinic's data", async () => {
      const a = await signUp('Clinic A', 'owner@a.dz');
      const b = await signUp('Clinic B', 'owner@b.dz');
      const invA = await invite(a, 'staff@a.dz', 'RECEPTIONIST');
      await invite(b, 'staff@b.dz', 'DENTIST');

      const asB = (req: request.Test) =>
        req.auth(b.accessToken, { type: 'bearer' });

      const org = await asB(http().get('/organization')).expect(200);
      expect(org.body.name).toBe('Clinic B');

      const members = await asB(http().get('/organization/members')).expect(
        200,
      );
      expect((members.body as MemberDto[]).map((m) => m.email)).toEqual([
        'owner@b.dz',
      ]);

      const invitations = await asB(http().get('/invitations')).expect(200);
      expect((invitations.body as InvitationDto[]).map((i) => i.email)).toEqual(
        ['staff@b.dz'],
      );

      // Clinic B cannot revoke clinic A's invitation, even knowing its id.
      await asB(http().delete(`/invitations/${invA.id}`)).expect(404);
      const stillPending = await t.prisma.invitation.findUniqueOrThrow({
        where: { id: invA.id },
      });
      expect(stillPending.revokedAt).toBeNull();

      // A clinic id in the request is ignored: the clinic comes from the token.
      const spoofed = await asB(
        http()
          .get('/organization/members')
          .query({ organizationId: a.user.organization.id })
          .set('x-organization-id', a.user.organization.id),
      ).expect(200);
      expect((spoofed.body as MemberDto[]).map((m) => m.email)).toEqual([
        'owner@b.dz',
      ]);
    });
  });
});
