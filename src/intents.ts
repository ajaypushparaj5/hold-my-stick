export function intent(text: string) {
  const s = text
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/[?!.。]+$/, "");
  if (/^(ശരിയാണ്|ശരി|അതെ|confirm|yes)$/.test(s)) return "yes";
  if (/^(അല്ല|തിരുത്തുക|വേണ്ട|no|fix)$/.test(s)) return "no";
  if (/^(കഴിച്ചു|മരുന്ന് കഴിച്ചു|i took it|taken)$/.test(s)) return "taken";
  if (
    /വേദന|വീണു|നീര്|മരവിപ്പ്|പനി|തലകറക്കം|pain|swoll|fell|fever|numb|swelling/.test(
      s,
    )
  )
    return "symptom";
  if (/റെക്കോർഡ്|റെക്കോഡ്|record/.test(s)) return "record";
  if (/വിളിക്ക|call/.test(s)) return "call";
  if (/വ്യായാമ|exercise/.test(s)) return "exercise";
  if (/മരുന്ന്|മരുന്നുകൾ|ഗുളിക|medicine|tablet/.test(s)) return "medicine";
  if (/പ്ലാൻ|പദ്ധതി|plan|hold my stick/.test(s)) return "read";
  if (/ഡോക്ട|doctor|notes/.test(s)) return "notes";
  return "helper";
}
export function urgent(text: string) {
  return /നെഞ്ചുവേദന|നെഞ്ച് വേദന|ശ്വാസം മുട്ട|വീണു|മരവിപ്പ്|chest pain|can.t breathe|fell and|new numbness|swoll.*hot|hot.*swoll|നീര.*ചൂട|ചൂട.*നീര/i.test(
    text.normalize("NFC"),
  );
}
