"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import Image from "next/image";
import { getCountries, getCountryCallingCode } from "libphonenumber-js/min";
import { ArrowRight } from "lucide-react";
import { createReference, displayReference, FEE_LABEL, FEE_RUPEES, GENDER_OPTIONS, MAX_PROFILE_PHOTO_BYTES } from "@/lib/registration.mjs";
import { Button } from "@/components/ui/button";

const steps = ["Personal", "Academic", "Professional", "Payment"];

const regionNames = new Intl.DisplayNames("en", { type: "region" });
const dialingCodes = getCountries().map((country) => ({
  country,
  name: regionNames.of(country) ?? country,
  code: `+${getCountryCallingCode(country)}`,
})).sort((a, b) => a.name.localeCompare(b.name, "en"));

type Result = { message: string; reference?: string; registrationId?: string; retryReference?: boolean };

async function send(path: string, body: FormData): Promise<Result> {
  try {
    const response = await fetch(path, { method: "POST", body });
    return await response.json();
  } catch {
    return { message: "The registration service is temporarily unavailable. Please try again." };
  }
}

export function Membership() {
  const [step, setStep] = useState(0);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const privateReference = useRef("");
  const [application, submit, submitting] = useActionState(async (_previous: Result, form: FormData) => {
    privateReference.current ||= createReference();
    form.set("reference", privateReference.current);
    const result = await send("/api/registrations", form);
    if (!result.retryReference) return result;
    privateReference.current = createReference();
    form.set("reference", privateReference.current);
    return send("/api/registrations", form);
  }, { message: "" });
  const [status, lookup, checking] = useActionState(
    (_previous: Result, form: FormData) => send("/api/registration-status", form),
    { message: "" },
  );

  function goToStep(next: number) {
    setStep(next);
    requestAnimationFrame(() => stepHeading.current?.focus());
  }

  return (
    <section id="membership" className="membership" aria-labelledby="membership-title">
      <div className="shell membership-grid">
        <div>
          <h2 id="membership-title">Join your alumni network.</h2>
          <p>Membership is {FEE_LABEL}. Use the QR code or bank details to pay, then submit your transaction reference and payment screenshot for staff verification.</p>
          <a href="/payment-qr.png" className="my-5 inline-flex max-w-full flex-col items-start gap-2 underline">
            <Image src="/payment-qr.png" alt="HDFC payment QR code for NIPER Raebareli Alumni Association" width={410} height={415} className="h-auto w-64 max-w-full rounded-lg" />
            <span>Open payment QR code</span>
          </a>
          <dl className="payment-details">
            <div><dt>Beneficiary</dt><dd>NIPER Raebareli Alumni Association</dd></div>
            <div><dt>Bank</dt><dd>HDFC Bank</dd></div>
            <div><dt>Account number</dt><dd>50100728693241</dd></div>
            <div><dt>IFSC</dt><dd>HDFC0009510</dd></div>
          </dl>
          <form action={lookup} className="status-form">
            <label htmlFor="reference">Check your registration</label>
            <div>
              <input id="reference" name="reference" placeholder="Private reference" required minLength={8} maxLength={32} autoCapitalize="characters" spellCheck={false} />
              <Button variant="outline" disabled={checking}>{checking ? "Checking…" : "Check status"}</Button>
            </div>
            <p role="status">{status.message}{status.registrationId && <> Registration ID <strong>{status.registrationId}</strong></>}</p>
          </form>
        </div>
        <form className="application-form" method="post" action="/api/registrations" encType="multipart/form-data" onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const firstName = form.elements.namedItem("first_name") as HTMLInputElement;
          const middleName = form.elements.namedItem("middle_name") as HTMLInputElement;
          const lastName = form.elements.namedItem("last_name") as HTMLInputElement;
          const name = [firstName.value, middleName.value, lastName.value].map((part) => part.trim()).filter(Boolean).join(" ");
          firstName.setCustomValidity(firstName.value.trim() ? "" : "Enter your first name.");
          lastName.setCustomValidity(!lastName.value.trim() ? "Enter your last name." :
            name.length > 120 ? "Keep your full name to 120 characters or fewer." : "");
          const controls = Array.from(form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
            step === steps.length - 1 ? "[data-step] :is(input, select, textarea)" : `[data-step="${step}"] :is(input, select, textarea)`,
          ));
          const invalid = controls.find((control) => !control.validity.valid);
          if (invalid) {
            const invalidStep = Number(invalid.closest<HTMLElement>("[data-step]")?.dataset.step);
            if (invalidStep === step) invalid.reportValidity();
            else {
              setStep(invalidStep);
              requestAnimationFrame(() => invalid.reportValidity());
            }
            return;
          }
          if (step < steps.length - 1) {
            goToStep(step + 1);
            return;
          }
          const data = new FormData(form);
          data.set("name", name);
          data.delete("first_name");
          data.delete("middle_name");
          data.delete("last_name");
          const region = data.get("dialing_region");
          const dialingCode = dialingCodes.find(({ country }) => country === region)?.code;
          data.set("phone", `${dialingCode ?? ""} ${data.get("phone") ?? ""}`.trim());
          data.delete("dialing_region");
          startTransition(() => submit(data));
        }} noValidate>
          <h3>Alumni registration</h3>
          {!application.reference && <fieldset disabled={submitting}>
            <ol className="registration-progress" aria-label="Registration progress">
              {steps.map((label, index) => (
                <li key={label} aria-current={index === step ? "step" : undefined} data-complete={index < step}>
                  <span aria-hidden="true">{index + 1}</span>{label}
                </li>
              ))}
            </ol>
            <h4 className="registration-step-title" tabIndex={-1} ref={stepHeading}>{steps[step]} details</h4>
            <input type="hidden" name="amount" value={FEE_RUPEES} />
            <div hidden={step !== 0} data-step="0">
              <div className="form-fields">
              <div className="name-fields form-wide">
                <label>First name<input name="first_name" autoComplete="given-name" maxLength={120} required /></label>
                <label><span>Middle name <span className="optional">(optional)</span></span><input name="middle_name" autoComplete="additional-name" maxLength={120} /></label>
                <label>Last name<input name="last_name" autoComplete="family-name" maxLength={120} required /></label>
              </div>
              <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
              <fieldset className="phone-field">
                <legend>Phone number</legend>
                <div className="phone-control">
                  <select aria-label="Country calling code" name="dialing_region" defaultValue="IN" autoComplete="tel-country-code" required>
                    {dialingCodes.map(({ country, name, code }) => <option key={country} value={country}>{code} {name}</option>)}
                  </select>
                  <input aria-label="Phone number without country code" name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[0-9]{4,14}" maxLength={14} placeholder="9876543210" title="Enter the phone number using digits only." required />
                </div>
              </fieldset>
              <label>Gender<select name="gender" defaultValue="" required>
                <option value="" disabled>Select an option</option>
                {GENDER_OPTIONS.map((option) => <option key={option}>{option}</option>)}
              </select></label>
              <label>Current city<input name="city" autoComplete="address-level2" maxLength={120} required /></label>
              <label>Current country<input name="country" autoComplete="country-name" maxLength={120} required /></label>
              <label className="form-wide">Recent profile photo<input name="profile_photo" onChange={(event) => {
                const input = event.currentTarget;
                const tooLarge = (input.files?.[0]?.size ?? 0) > MAX_PROFILE_PHOTO_BYTES;
                input.setCustomValidity(tooLarge ? "Choose a profile photo up to 1 MB." : "");
                if (tooLarge) input.reportValidity();
              }} type="file" accept="image/png,image/jpeg" required aria-describedby="profile-photo-help" /><small id="profile-photo-help">PNG or JPEG, up to 1 MB. Visible to authorized staff only.</small></label>
              </div>
            </div>
            <div hidden={step !== 1} data-step="1">
              <div className="form-fields">
              <label>Department at NIPER Raebareli<input name="department" maxLength={120} required /></label>
              <label>Degree and specialisation<input name="programme" minLength={2} maxLength={120} required /></label>
              <label>NIPER enrollment or roll number<input name="enrollment_number" maxLength={80} required /></label>
              <label>Year of admission<input name="admission_year" type="number" min={2008} required /></label>
              <label>Graduation year<input name="year" type="number" min={2008} required /></label>
              </div>
            </div>
            <div hidden={step !== 2} data-step="2">
              <div className="form-fields">
              <label>Current employer or organization<input name="employer" autoComplete="organization" maxLength={160} required /><small>Enter “Not currently employed” if applicable.</small></label>
              <label>Current job title or role<input name="job_title" autoComplete="organization-title" maxLength={160} required /><small>Enter your current role or “Not applicable”.</small></label>
              <label>Industry or sector (optional)<input name="industry" maxLength={120} /></label>
              <label>LinkedIn profile URL (optional)<input name="linkedin_url" type="url" maxLength={300} placeholder="https://www.linkedin.com/in/your-profile" /></label>
              </div>
            </div>
            <div hidden={step !== 3} data-step="3">
              <div className="form-fields">
              <p className="form-fee form-wide">Registration fee <strong>{FEE_LABEL}</strong></p>
              <label>Transaction reference (UTR)<input name="transaction" minLength={6} maxLength={80} required /></label>
              <label className="form-wide">Payment screenshot<input name="screenshot" type="file" accept="image/png,image/jpeg" required aria-describedby="screenshot-help" /><small id="screenshot-help">PNG or JPEG, up to 5 MB. Show the amount and transaction reference.</small></label>
              </div>
            <label className="consent"><input type="checkbox" name="consent" required /> I agree to share these details, my profile photo, and the payment screenshot with the alumni association to maintain alumni records and review my registration and payment.</label>
            </div>
            <div className="registration-actions">
              {step > 0 && <Button type="button" variant="outline" onClick={() => goToStep(step - 1)}>Back</Button>}
              <Button type="submit" className="header-join">
                {submitting ? "Submitting…" : step === steps.length - 1 ? "Submit for verification" : "Continue"}
                <ArrowRight aria-hidden="true" />
              </Button>
            </div>
          </fieldset>}
          <div className="form-feedback" role="status">
            {application.message && <p>{application.message}</p>}
            {application.registrationId && <p>Registration ID <code>{application.registrationId}</code></p>}
            {application.reference && <p>Save your private reference to check your status. <code>{displayReference(application.reference)}</code></p>}
          </div>
        </form>
      </div>
    </section>
  );
}
