import { Input as InputPrimitive } from "@base-ui/react/input";
import { inputClassName } from "@nawet/ds-core/recipes/input";
import * as React from "react";

const Input = ({
  className,
  type,
  ...props
}: React.ComponentProps<"input">) => (
  <InputPrimitive
    type={type}
    data-slot="input"
    className={inputClassName(className)}
    {...props}
  />
);

export { Input };
