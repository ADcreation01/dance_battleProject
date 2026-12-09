/**
 * UPI deep link (REG-1). On a phone it opens GPay, PhonePe or Paytm with the amount filled;
 * as a QR code any UPI app can scan it.
 */
export function upiLink({
  upiId,
  payee,
  amountPaise,
  note,
}: {
  upiId: string;
  payee: string;
  amountPaise: number;
  note: string;
}) {
  const params = new URLSearchParams({
    pa: upiId,
    pn: payee,
    am: (amountPaise / 100).toFixed(2),
    cu: "INR",
    tn: note,
  });
  return `upi://pay?${params.toString()}`;
}
