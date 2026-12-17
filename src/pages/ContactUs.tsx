import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { Check, Loader2 } from "lucide-react";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { submitDemoRequest, TECH_COUNTS, isEmail, isPhone } from "@/utils/hubspotSubmit";

// Posts to the same "Clara – Book a Demo" HubSpot form as /book-demo. HubSpot shows the page name
// ("Contact Us | Clara AI") on each submission, so the two pages stay easy to tell apart.

type Form = { email: string; name: string; company: string; phone: string; techs: string };
const EMPTY: Form = { email: "", name: "", company: "", phone: "", techs: "" };

const inputCls = (invalid: boolean) =>
  `w-full rounded-xl border bg-white px-4 py-3 text-[15px] text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-900 focus:ring-4 focus:ring-slate-900/5 ${
    invalid ? "border-[#E11A2B]" : "border-slate-200"
  }`;

const ContactUs = () => {
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "failed">("idle");

  const set = (k: keyof Form, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const validate = () => {
    const e: Partial<Record<keyof Form, string>> = {};
    if (!form.name.trim()) e.name = "Enter your name";
    if (!isEmail(form.email)) e.email = "Enter a valid email";
    if (!form.company.trim()) e.company = "Enter your company name";
    if (!isPhone(form.phone)) e.phone = "Enter a valid phone number";
    if (!form.techs) e.techs = "Select your tech count";
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) document.getElementById(`cu-${first}`)?.focus();
    return !first;
  };

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!validate()) return;
    setStatus("sending");
    try {
      await submitDemoRequest({ ...form, source: "the Contact us page" });
      setStatus("done");
    } catch (err) {
      console.error(err);
      setStatus("failed");
    }
  };

  const field = (k: Exclude<keyof Form, "techs">, label: string, type: string, autoComplete: string, placeholder: string) => (
    <div>
      <label htmlFor={`cu-${k}`} className="mb-2 block text-sm font-medium text-slate-700">
        {label} <span className="text-[#E11A2B]">*</span>
      </label>
      <input
        id={`cu-${k}`}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={form[k]}
        onChange={(e) => set(k, e.target.value)}
        aria-invalid={!!errors[k]}
        className={inputCls(!!errors[k])}
      />
      {errors[k] && <p className="mt-1.5 text-[13px] text-[#C8102E]">{errors[k]}</p>}
    </div>
  );

  return (
    <div className="min-h-screen bg-white">
      <Helmet>
        <title>Contact Us | Clara AI</title>
        <meta
          name="description"
          content="Get in touch with the Clara AI team. We're here to help roofing companies inspect faster, answer every call, and collect payments automatically."
        />
      </Helmet>

      <Navigation />

      <section className="pt-32 pb-20 px-6 bg-gradient-to-br from-white via-[#fafafa] to-[#ffecef]">
        <div className="max-w-3xl mx-auto text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-6 text-slate-900">Contact Us</h1>
          <p className="text-lg text-slate-600">
            Have questions? We'd love to hear from you. Fill out the form below and we'll get back to you shortly.
          </p>
        </div>

        <div className="max-w-2xl mx-auto bg-white p-8 md:p-12 rounded-3xl shadow-xl border border-slate-100">
          {status === "done" ? (
            <div className="py-6 text-center" role="status">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#E11A2B] text-white">
                <Check className="h-6 w-6" />
              </div>
              <h2 className="mt-5 text-2xl font-semibold text-slate-900">Thanks, {form.name.trim().split(/\s+/)[0]}.</h2>
              <p className="mt-2 text-slate-600">
                We got your message and will get back to you at {form.email.trim()} shortly.
              </p>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="grid gap-5">
              {field("name", "Name", "text", "name", "Jane Smith")}
              {field("email", "Work email", "email", "email", "jane@company.com")}
              {field("company", "Company name", "text", "organization", "Smith Fire Protection")}
              {field("phone", "Phone number", "tel", "tel", "(555) 123-4567")}
              <div>
                <label htmlFor="cu-techs" className="mb-2 block text-sm font-medium text-slate-700">
                  Tech count <span className="text-[#E11A2B]">*</span>
                </label>
                <select
                  id="cu-techs"
                  value={form.techs}
                  onChange={(e) => set("techs", e.target.value)}
                  aria-invalid={!!errors.techs}
                  className={`${inputCls(!!errors.techs)} ${form.techs ? "" : "text-slate-400"}`}
                >
                  <option value="" disabled>
                    How many technicians?
                  </option>
                  {TECH_COUNTS.map((t) => (
                    <option key={t} value={t} className="text-slate-900">
                      {t}
                    </option>
                  ))}
                </select>
                {errors.techs && <p className="mt-1.5 text-[13px] text-[#C8102E]">{errors.techs}</p>}
              </div>

              <button
                type="submit"
                disabled={status === "sending"}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-[#E11A2B] px-6 py-3.5 text-[15px] font-semibold text-white transition hover:bg-slate-900 disabled:cursor-wait disabled:opacity-80"
              >
                {status === "sending" && <Loader2 className="h-4 w-4 animate-spin" />}
                {status === "sending" ? "Sending…" : "Send message"}
              </button>

              {status === "failed" && (
                <p role="alert" className="rounded-2xl border border-[#F3C9CF] bg-[#FDF5F6] p-4 text-sm text-slate-700">
                  We couldn't send your message just now.{" "}
                  <button type="button" onClick={() => submit()} className="font-medium underline underline-offset-2">
                    Try again
                  </button>
                  .
                </p>
              )}
            </form>
          )}
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default ContactUs;
