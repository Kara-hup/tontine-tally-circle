export function formatMoney(n: number, currency: string) {
  return `${new Intl.NumberFormat("fr-FR").format(n)} ${currency}`;
}

export function cleanPhone(phone: string) {
  return phone.replace(/[^\d+]/g, "");
}

export function contributionMessage(p: {
  tontine: string;
  member: string;
  amount: number;
  currency: string;
  total: number;
  link: string;
}) {
  return `Tontine « ${p.tontine} » : cotisation de ${p.member} reçue — ${formatMoney(p.amount, p.currency)}. Caisse totale : ${formatMoney(p.total, p.currency)}. Suivi en direct : ${p.link}`;
}

export function whatsappLink(phone: string, text: string) {
  return `https://wa.me/${cleanPhone(phone).replace(/^\+/, "")}?text=${encodeURIComponent(text)}`;
}

export function smsLink(phones: string[], text: string) {
  return `sms:${phones.map(cleanPhone).filter(Boolean).join(",")}?body=${encodeURIComponent(text)}`;
}
