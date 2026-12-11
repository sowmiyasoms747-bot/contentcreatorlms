/** Password rules shared by first-time setup and Settings › Security. */
export const passwordRules = (pw: string) => [
  { id: 'len', label: 'At least 8 characters', ok: pw.length >= 8 },
  { id: 'cap', label: 'One capital letter', ok: /[A-Z]/.test(pw) },
  { id: 'num', label: 'One number', ok: /\d/.test(pw) },
];
