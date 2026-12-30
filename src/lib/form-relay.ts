// Forms on the calendar page go to CONington's inbox through FormSubmit, a
// free form-to-email relay with no account or API key. The address was
// confirmed with FormSubmit once, so every form that uses it just works.
const CONTACT_EMAIL = "shaunsmith@conington.org";

export const FORMSUBMIT_URL = `https://formsubmit.co/ajax/${CONTACT_EMAIL}`;
