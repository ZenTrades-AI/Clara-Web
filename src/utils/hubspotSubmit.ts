// Submits a custom form to a HubSpot form through the Forms API (no auth needed, CORS enabled).
// https://legacydocs.hubspot.com/docs/methods/forms/submit_form

export const HUBSPOT_PORTAL_ID = "45865556";
// "Clara – Book a Demo" form, used by /book-demo and /contact (Email, First/Last name, Company name,
// Phone number, Number of Techs).
export const HUBSPOT_BOOK_DEMO_FORM_ID = "44e2e3ff-3790-4452-a1f2-20f228112849";

export interface HubSpotField {
  name: string;
  value: string;
  // CRM object the property belongs to ("0-1" = contact). Forms built in HubSpot's new editor
  // only save fields that name their object, so contact is the default.
  objectTypeId?: string;
}

interface HubSpotError {
  message?: string;
  errorType?: string;
}

const readCookie = (name: string) =>
  document.cookie
    .split("; ")
    .find((c) => c.startsWith(name + "="))
    ?.split("=")[1];

/**
 * Posts the fields to the HubSpot form. If HubSpot rejects fields the form doesn't define
 * (FIELD_NOT_IN_FORM_DEFINITION), it resends without them, so extra fields never cost a lead.
 * Resolves with the fields HubSpot accepted ("object/name"); throws if the submission still fails.
 */
export async function submitToHubSpotForm(
  fields: HubSpotField[],
  formId = HUBSPOT_BOOK_DEMO_FORM_ID
): Promise<string[]> {
  const url = `https://api.hsforms.com/submissions/v3/integration/submit/${HUBSPOT_PORTAL_ID}/${formId}`;
  const hutk = readCookie("hubspotutk");
  const remaining = fields
    .filter((f) => f.value.trim() !== "")
    .map((f) => ({ objectTypeId: "0-1", ...f }));

  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fields: remaining,
        context: {
          pageUri: window.location.href,
          pageName: document.title,
          ...(hutk ? { hutk } : {}),
        },
      }),
    });
    if (res.ok) return remaining.map((f) => `${f.objectTypeId}/${f.name}`);

    const body = (await res.json().catch(() => ({}))) as { errors?: HubSpotError[] };
    // Messages look like "Error in 'fields.phone'..." and may carry the object, e.g. "fields.0-2/phone".
    const unknown = (body.errors || [])
      .filter((e) => e.errorType === "FIELD_NOT_IN_FORM_DEFINITION")
      .map((e) => /fields\.(?:(\d+-\d+)\/)?([\w-]+)/.exec(e.message || ""))
      .filter((m): m is RegExpExecArray => !!m && m[2] !== "email")
      .map((m) => ({ objectTypeId: m[1], name: m[2] }));
    if (!unknown.length) {
      throw new Error(`HubSpot submission failed (${res.status}): ${JSON.stringify(body.errors || body)}`);
    }
    console.warn("HubSpot form does not define these fields, resending without them:", unknown);
    for (const u of unknown) {
      // With no object in the message, drop the first field of that name (contact before company),
      // so a same-named field on the other object gets its turn on the next attempt.
      const i = remaining.findIndex((f) => f.name === u.name && (!u.objectTypeId || f.objectTypeId === u.objectTypeId));
      if (i >= 0) remaining.splice(i, 1);
    }
  }
  throw new Error("HubSpot submission failed after removing unknown fields");
}

export const TECH_COUNTS = ["1\u20135", "5\u201320", "20\u201350", "50\u2013100", "100+"];

export interface DemoRequest {
  email: string;
  name: string;
  company: string;
  phone: string;
  techs: string;
  /** Where the request came from, e.g. "the Book a demo page". Goes in the message field. */
  source: string;
}

/**
 * Sends a demo request to the "Clara \u2013 Book a Demo" HubSpot form (used by /book-demo and /contact).
 * Each value goes to both the contact (0-1) and the company (0-2) property, since the form can use
 * either; HubSpot rejects the ones the form lacks and submitToHubSpotForm drops them.
 * Tech count: contact "Number of Techs" (number_of_techs) / company "Number of Tech" (number_of_tech).
 */
export function submitDemoRequest(r: DemoRequest) {
  const [firstname, ...rest] = r.name.trim().split(/\s+/);
  const techs = r.techs.replace(/\u2013/g, "-");
  const company = r.company.trim();
  const phone = r.phone.trim();
  return submitToHubSpotForm(
    [
      { name: "email", value: r.email.trim() },
      { name: "firstname", value: firstname },
      { name: "lastname", value: rest.join(" ") },
      { name: "company", value: company },
      { name: "name", value: company, objectTypeId: "0-2" },
      { name: "phone", value: phone },
      { name: "phone", value: phone, objectTypeId: "0-2" },
      { name: "number_of_techs", value: techs },
      { name: "number_of_tech", value: techs, objectTypeId: "0-2" },
      { name: "message", value: `Tech count: ${techs}\nSubmitted from ${r.source}` },
    ],
    HUBSPOT_BOOK_DEMO_FORM_ID
  );
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
export const isPhone = (v: string) => v.replace(/\D/g, "").length >= 7;
