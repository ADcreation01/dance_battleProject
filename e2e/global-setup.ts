import { saveLogins, type Role } from "./support/auth";

const roles: Role[] = ["dancer", "organizer", "approver", "gate", "judge", "admin"];

export default async function globalSetup() {
  await saveLogins(roles);
}
