import type { FieldValues, Resolver } from "react-hook-form";

/**
 * Loads the validation rules on the first submit, so zod stays out of the first page load.
 * Pass a function that imports the schema and returns a resolver for it.
 */
export const lazyResolver =
  <TIn extends FieldValues, TOut>(
    load: () => Promise<Resolver<TIn, unknown, TOut>>,
  ): Resolver<TIn, unknown, TOut> =>
  async (values, context, options) =>
    (await load())(values, context, options);
