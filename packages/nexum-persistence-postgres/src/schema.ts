/** PostgreSQL 适配器为 Session Skill binding 预留的迁移契约。 */

export const NEXUM_POSTGRES_SESSION_SKILL_BINDING_SCHEMA = {
  table: "nexum_session_skill_binding",
  columns: {
    sessionID: "session_id",
    skillID: "skill_id",
    skillDigest: "skill_digest",
    status: "status",
    updatedAt: "updated_at",
  },
  primaryKey: ["session_id", "skill_id"],
} as const
