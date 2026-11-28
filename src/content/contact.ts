// Public commercial contact confirmed by the owner; shared by links and forms.
export const officialPhone = '+573124433217';
export const officialPhoneDisplay = '+57 3124433217';
export const whatsappNumber = (import.meta.env.PUBLIC_WHATSAPP_NUMBER?.trim() || officialPhone).replace(/\D/g, "");
if (whatsappNumber !== officialPhone.slice(1)) {
  throw new Error('PUBLIC_WHATSAPP_NUMBER debe coincidir con el contacto oficial Cripton: 573124433217.');
}
