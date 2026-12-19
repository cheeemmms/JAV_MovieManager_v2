import type { ReactNode } from "react"
import { Controller, useFormContext } from "react-hook-form"
import { Checkbox } from "@/components/ui/checkbox"
import type { SettingsForm } from "./settingsSchema"

interface CheckboxFieldProps {
  name: keyof SettingsForm
  id: string
  labelClassName?: string
  children: ReactNode
}

export function CheckboxField({ name, id, labelClassName = "text-sm font-medium cursor-pointer", children }: CheckboxFieldProps) {
  const { control } = useFormContext<SettingsForm>()
  return (
    <div className="flex items-center gap-2">
      <Controller
        name={name}
        control={control}
        render={({ field }) => (
          <Checkbox
            id={id}
            checked={Boolean(field.value)}
            onCheckedChange={field.onChange}
          />
        )}
      />
      <label htmlFor={id} className={labelClassName}>
        {children}
      </label>
    </div>
  )
}
