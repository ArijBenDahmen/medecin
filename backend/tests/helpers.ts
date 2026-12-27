import request from "supertest";
import type { Express } from "express";
import { seedIfNeeded } from "../src/seed.js";

export async function loginAs(
  app: Express,
  username: string,
  password: string,
) {
  await seedIfNeeded();
  const agent = request.agent(app);
  const response = await agent.post("/api/v1/auth/login").send({ username, password });
  if (response.status !== 200) {
    throw new Error(`Login failed for ${username}: ${response.status} ${JSON.stringify(response.body)}`);
  }
  return { agent, csrf: response.body.csrfToken as string, user: response.body.user };
}
