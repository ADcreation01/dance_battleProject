/** The button's words: audience tickets are bought, every other category is registered for. */
export function actionLabel(onlyAudience: boolean) {
  return onlyAudience ? "Buy ticket" : "Register now";
}
