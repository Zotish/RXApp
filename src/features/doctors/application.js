/* A doctor's own request to be listed in Veda: the rules for what they fill in, shared by the app and the API
   (plain functions, no React). The request waits until an admin has checked it; see server/routes/public.js. */
import { isDoctorType } from './doctorTypes.js';
import { parseDays, parseHours } from './schedule.js';

/** A request is waiting, was turned down, or was accepted. A doctor the admin added has no request and counts as accepted. */
export const REQUEST_STATES = ['pending', 'rejected', 'approved'];

/** BMDC registration numbers are a few digits, often after a letter: "A-12345", "12345", "D 4321". */
const BMDC = /^([A-Za-z]{0,2})[-\s]?(\d{2,7})$/;
/** "a 12345" → "A-12345"; null when it is not a registration number. */
export function bmdcNumber(text) {
  const found = BMDC.exec(String(text ?? '').trim());
  if (!found) return null;
  return found[1] ? `${found[1].toUpperCase()}-${found[2]}` : found[2];
}

/** The two steps of the form and the fields each one asks for. */
export const STEPS = [
  ['name', 'doctor_type', 'bmdc_number', 'qualification', 'experience_years'],
  ['available_days', 'available_hours', 'consultation_fee', 'bio'],
];

const blank = (value) => String(value ?? '').trim() === '';
const wholeNumber = (value, max) => /^\d{1,6}$/.test(String(value).trim()) && Number(value) <= max;

/**
 * What is still wrong in a request, by field: { bmdc_number: 'Enter your BMDC registration number, such as A-12345' }.
 * The messages are plain English phrases; the app shows them in the person's language.
 */
export function requestProblems(form = {}) {
  const problems = {};
  if (blank(form.name)) problems.name = 'Enter the name patients will see';
  if (!isDoctorType(form.doctor_type)) problems.doctor_type = 'Choose the kind of doctor you are';
  if (!bmdcNumber(form.bmdc_number)) problems.bmdc_number = 'Enter your BMDC registration number, such as A-12345';
  if (blank(form.qualification)) problems.qualification = 'Enter your qualification';
  if (!blank(form.experience_years) && !wholeNumber(form.experience_years, 70)) problems.experience_years = 'Enter your experience in whole years';
  if (!parseDays(form.available_days)) problems.available_days = 'Choose the days you see patients';
  if (!parseHours(form.available_hours)) problems.available_hours = 'Choose a start and an end time, with the end after the start';
  if (!blank(form.consultation_fee) && !wholeNumber(form.consultation_fee, 100000)) problems.consultation_fee = 'Enter the fee in taka, numbers only';
  return problems;
}

/** The problems of one step only (0 or 1), for its Continue button. */
export const stepProblems = (form, step) => Object.fromEntries(Object.entries(requestProblems(form)).filter(([field]) => STEPS[step]?.includes(field)));
