// src/lib/auditLog.js
import { supabase } from "../supabaseClient";

/**
 * Insert an audit log entry. Fails silently (console.warn only) so that
 * a logging failure never blocks the user-facing action.
 *
 * @param {object} opts
 * @param {object} opts.profile      - current user profile (needs id, role, full_name)
 * @param {number} opts.clinicId     - clinic context (required for admin visibility)
 * @param {string} opts.action       - e.g. 'view_record_history', 'update_emr'
 * @param {string} opts.entityType   - e.g. 'emr', 'consent', 'message'
 * @param {string|number} opts.entityId
 * @param {string} [opts.patientId]  - subject patient, if any
 * @param {object} [opts.metadata]   - extra context (title, reason, etc.)
 */
export async function logAction({
  profile,
  clinicId,
  action,
  entityType,
  entityId,
  patientId,
  metadata = {},
}) {
  if (!profile?.id || !action) return;

  try {
    const { error } = await supabase.from("audit_logs").insert({
      clinic_id: clinicId ?? null,
      actor_id: profile.id,
      actor_role: profile.role,
      actor_name: profile.full_name || profile.email || "Unknown",
      action,
      entity_type: entityType,
      entity_id: entityId != null ? String(entityId) : null,
      patient_id: patientId ?? null,
      metadata,
    });
    if (error) console.warn("[audit] insert failed:", error.message);
  } catch (err) {
    console.warn("[audit] insert exception:", err);
  }
}