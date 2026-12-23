import type { ElementType, ComponentPropsWithoutRef } from "react";

type CardProps<C extends ElementType> = { as?: C } & Omit<ComponentPropsWithoutRef<C>, "as">;

export function Card<C extends ElementType = "div">({ as, className, ...rest }: CardProps<C>) {
  const Component = as ?? "div";
  const mergedClassName = `panel p-4 sm:p-5 ${className ?? ""}`;
  const props = { className: mergedClassName, ...rest } as ComponentPropsWithoutRef<C>;
  return <Component {...props} />;
}
