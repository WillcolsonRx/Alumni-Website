export const FEE_RUPEES = 5900;
export const FEE_LABEL = `₹${FEE_RUPEES.toLocaleString("en-IN")}`;
export const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
export const MAX_PROFILE_PHOTO_BYTES = 1 * 1024 * 1024;
export const GENDER_OPTIONS = ["Male", "Female"];

const referenceAlphabet = "23456789abcdefghjkmnpqrstuvwxyz";
export const REFERENCE_PATTERN = /^(?:[23456789abcdefghjkmnpqrstuvwxyz]{8}|[a-f0-9]{32})$/;

export function createReference() {
  const limit = 256 - 256 % referenceAlphabet.length;
  let reference = "";
  while (reference.length < 8) {
    for (const value of crypto.getRandomValues(new Uint8Array(8))) {
      if (value < limit) reference += referenceAlphabet[value % referenceAlphabet.length];
      if (reference.length === 8) break;
    }
  }
  return reference;
}

export function displayReference(reference) {
  return reference.length === 8 ? reference.toUpperCase() : reference;
}
