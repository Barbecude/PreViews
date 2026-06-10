// @ts-nocheck`nimport * as React from "react"
// @ts-nocheck`nimport {
// @ts-nocheck`n  DayPicker,
// @ts-nocheck`n  getDefaultClassNames,
// @ts-nocheck`n  type DayButton,
// @ts-nocheck`n  type Locale,
// @ts-nocheck`n} from "react-day-picker"
// @ts-nocheck`n
// @ts-nocheck`nimport { cn } from "@/lib/utils"
// @ts-nocheck`nimport { Button, buttonVariants } from "@/components/ui/button"
// @ts-nocheck`nimport { ChevronLeftIcon, ChevronRightIcon, ChevronDownIcon } from "lucide-react"
// @ts-nocheck`n
// @ts-nocheck`nfunction Calendar({
// @ts-nocheck`n  className,
// @ts-nocheck`n  classNames,
// @ts-nocheck`n  showOutsideDays = true,
// @ts-nocheck`n  captionLayout = "label",
// @ts-nocheck`n  buttonVariant = "ghost",
// @ts-nocheck`n  locale,
// @ts-nocheck`n  formatters,
// @ts-nocheck`n  components,
// @ts-nocheck`n  ...props
// @ts-nocheck`n}: React.ComponentProps<typeof DayPicker> & {
// @ts-nocheck`n  buttonVariant?: React.ComponentProps<typeof Button>["variant"]
// @ts-nocheck`n}) {
// @ts-nocheck`n  const defaultClassNames = getDefaultClassNames()
// @ts-nocheck`n
// @ts-nocheck`n  return (
// @ts-nocheck`n    <DayPicker
// @ts-nocheck`n      showOutsideDays={showOutsideDays}
// @ts-nocheck`n      className={cn(
// @ts-nocheck`n        "group/calendar bg-background p-3 [--cell-radius:var(--radius-2xl)] [--cell-size:--spacing(8)] in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent",
// @ts-nocheck`n        String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
// @ts-nocheck`n        String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
// @ts-nocheck`n        className
// @ts-nocheck`n      )}
// @ts-nocheck`n      captionLayout={captionLayout}
// @ts-nocheck`n      locale={locale}
// @ts-nocheck`n      formatters={{
// @ts-nocheck`n        formatMonthDropdown: (date) =>
// @ts-nocheck`n          date.toLocaleString(locale?.code, { month: "short" }),
// @ts-nocheck`n        ...formatters,
// @ts-nocheck`n      }}
// @ts-nocheck`n      classNames={{
// @ts-nocheck`n        root: cn("w-fit", defaultClassNames.root),
// @ts-nocheck`n        months: cn(
// @ts-nocheck`n          "relative flex flex-col gap-4 md:flex-row",
// @ts-nocheck`n          defaultClassNames.months
// @ts-nocheck`n        ),
// @ts-nocheck`n        month: cn("flex w-full flex-col gap-4", defaultClassNames.month),
// @ts-nocheck`n        nav: cn(
// @ts-nocheck`n          "absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1",
// @ts-nocheck`n          defaultClassNames.nav
// @ts-nocheck`n        ),
// @ts-nocheck`n        button_previous: cn(
// @ts-nocheck`n          buttonVariants({ variant: buttonVariant }),
// @ts-nocheck`n          "size-(--cell-size) p-0 select-none aria-disabled:opacity-50",
// @ts-nocheck`n          defaultClassNames.button_previous
// @ts-nocheck`n        ),
// @ts-nocheck`n        button_next: cn(
// @ts-nocheck`n          buttonVariants({ variant: buttonVariant }),
// @ts-nocheck`n          "size-(--cell-size) p-0 select-none aria-disabled:opacity-50",
// @ts-nocheck`n          defaultClassNames.button_next
// @ts-nocheck`n        ),
// @ts-nocheck`n        month_caption: cn(
// @ts-nocheck`n          "flex h-(--cell-size) w-full items-center justify-center px-(--cell-size)",
// @ts-nocheck`n          defaultClassNames.month_caption
// @ts-nocheck`n        ),
// @ts-nocheck`n        dropdowns: cn(
// @ts-nocheck`n          "flex h-(--cell-size) w-full items-center justify-center gap-1.5 text-sm font-medium",
// @ts-nocheck`n          defaultClassNames.dropdowns
// @ts-nocheck`n        ),
// @ts-nocheck`n        dropdown_root: cn(
// @ts-nocheck`n          "relative rounded-(--cell-radius)",
// @ts-nocheck`n          defaultClassNames.dropdown_root
// @ts-nocheck`n        ),
// @ts-nocheck`n        dropdown: cn(
// @ts-nocheck`n          "absolute inset-0 bg-popover opacity-0",
// @ts-nocheck`n          defaultClassNames.dropdown
// @ts-nocheck`n        ),
// @ts-nocheck`n        caption_label: cn(
// @ts-nocheck`n          "font-medium select-none",
// @ts-nocheck`n          captionLayout === "label"
// @ts-nocheck`n            ? "text-sm"
// @ts-nocheck`n            : "flex items-center gap-1 rounded-(--cell-radius) text-sm [&>svg]:size-3.5 [&>svg]:text-muted-foreground",
// @ts-nocheck`n          defaultClassNames.caption_label
// @ts-nocheck`n        ),
// @ts-nocheck`n        table: "w-full border-collapse",
// @ts-nocheck`n        weekdays: cn("flex", defaultClassNames.weekdays),
// @ts-nocheck`n        weekday: cn(
// @ts-nocheck`n          "flex-1 rounded-(--cell-radius) text-[0.8rem] font-normal text-muted-foreground select-none",
// @ts-nocheck`n          defaultClassNames.weekday
// @ts-nocheck`n        ),
// @ts-nocheck`n        week: cn("mt-2 flex w-full", defaultClassNames.week),
// @ts-nocheck`n        week_number_header: cn(
// @ts-nocheck`n          "w-(--cell-size) select-none",
// @ts-nocheck`n          defaultClassNames.week_number_header
// @ts-nocheck`n        ),
// @ts-nocheck`n        week_number: cn(
// @ts-nocheck`n          "text-[0.8rem] text-muted-foreground select-none",
// @ts-nocheck`n          defaultClassNames.week_number
// @ts-nocheck`n        ),
// @ts-nocheck`n        day: cn(
// @ts-nocheck`n          "group/day relative aspect-square h-full w-full rounded-(--cell-radius) p-0 text-center select-none [&:last-child[data-selected=true]_button]:rounded-r-(--cell-radius)",
// @ts-nocheck`n          props.showWeekNumber
// @ts-nocheck`n            ? "[&:nth-child(2)[data-selected=true]_button]:rounded-l-(--cell-radius)"
// @ts-nocheck`n            : "[&:first-child[data-selected=true]_button]:rounded-l-(--cell-radius)",
// @ts-nocheck`n          defaultClassNames.day
// @ts-nocheck`n        ),
// @ts-nocheck`n        range_start: cn(
// @ts-nocheck`n          "relative isolate z-0 rounded-l-(--cell-radius) bg-muted after:absolute after:inset-y-0 after:right-0 after:w-4 after:bg-muted",
// @ts-nocheck`n          defaultClassNames.range_start
// @ts-nocheck`n        ),
// @ts-nocheck`n        range_middle: cn("rounded-none", defaultClassNames.range_middle),
// @ts-nocheck`n        range_end: cn(
// @ts-nocheck`n          "relative isolate z-0 rounded-r-(--cell-radius) bg-muted after:absolute after:inset-y-0 after:left-0 after:w-4 after:bg-muted",
// @ts-nocheck`n          defaultClassNames.range_end
// @ts-nocheck`n        ),
// @ts-nocheck`n        today: cn(
// @ts-nocheck`n          "rounded-(--cell-radius) bg-muted text-foreground data-[selected=true]:rounded-none",
// @ts-nocheck`n          defaultClassNames.today
// @ts-nocheck`n        ),
// @ts-nocheck`n        outside: cn(
// @ts-nocheck`n          "text-muted-foreground aria-selected:text-muted-foreground",
// @ts-nocheck`n          defaultClassNames.outside
// @ts-nocheck`n        ),
// @ts-nocheck`n        disabled: cn(
// @ts-nocheck`n          "text-muted-foreground opacity-50",
// @ts-nocheck`n          defaultClassNames.disabled
// @ts-nocheck`n        ),
// @ts-nocheck`n        hidden: cn("invisible", defaultClassNames.hidden),
// @ts-nocheck`n        ...classNames,
// @ts-nocheck`n      }}
// @ts-nocheck`n      components={{
// @ts-nocheck`n        Root: ({ className, rootRef, ...props }) => {
// @ts-nocheck`n          return (
// @ts-nocheck`n            <div
// @ts-nocheck`n              data-slot="calendar"
// @ts-nocheck`n              ref={rootRef}
// @ts-nocheck`n              className={cn(className)}
// @ts-nocheck`n              {...props}
// @ts-nocheck`n            />
// @ts-nocheck`n          )
// @ts-nocheck`n        },
// @ts-nocheck`n        Chevron: ({ className, orientation, ...props }) => {
// @ts-nocheck`n          if (orientation === "left") {
// @ts-nocheck`n            return (
// @ts-nocheck`n              <ChevronLeftIcon className={cn("size-4", className)} {...props} />
// @ts-nocheck`n            )
// @ts-nocheck`n          }
// @ts-nocheck`n
// @ts-nocheck`n          if (orientation === "right") {
// @ts-nocheck`n            return (
// @ts-nocheck`n              <ChevronRightIcon className={cn("size-4", className)} {...props} />
// @ts-nocheck`n            )
// @ts-nocheck`n          }
// @ts-nocheck`n
// @ts-nocheck`n          return (
// @ts-nocheck`n            <ChevronDownIcon className={cn("size-4", className)} {...props} />
// @ts-nocheck`n          )
// @ts-nocheck`n        },
// @ts-nocheck`n        DayButton: ({ ...props }) => (
// @ts-nocheck`n          <CalendarDayButton locale={locale} {...props} />
// @ts-nocheck`n        ),
// @ts-nocheck`n        WeekNumber: ({ children, ...props }) => {
// @ts-nocheck`n          return (
// @ts-nocheck`n            <td {...props}>
// @ts-nocheck`n              <div className="flex size-(--cell-size) items-center justify-center text-center">
// @ts-nocheck`n                {children}
// @ts-nocheck`n              </div>
// @ts-nocheck`n            </td>
// @ts-nocheck`n          )
// @ts-nocheck`n        },
// @ts-nocheck`n        ...components,
// @ts-nocheck`n      }}
// @ts-nocheck`n      {...props}
// @ts-nocheck`n    />
// @ts-nocheck`n  )
// @ts-nocheck`n}
// @ts-nocheck`n
// @ts-nocheck`nfunction CalendarDayButton({
// @ts-nocheck`n  className,
// @ts-nocheck`n  day,
// @ts-nocheck`n  modifiers,
// @ts-nocheck`n  locale,
// @ts-nocheck`n  ...props
// @ts-nocheck`n}: React.ComponentProps<typeof DayButton> & { locale?: Partial<Locale> }) {
// @ts-nocheck`n  const defaultClassNames = getDefaultClassNames()
// @ts-nocheck`n
// @ts-nocheck`n  const ref = React.useRef<HTMLButtonElement>(null)
// @ts-nocheck`n  React.useEffect(() => {
// @ts-nocheck`n    if (modifiers.focused) ref.current?.focus()
// @ts-nocheck`n  }, [modifiers.focused])
// @ts-nocheck`n
// @ts-nocheck`n  return (
// @ts-nocheck`n    <Button
// @ts-nocheck`n      ref={ref}
// @ts-nocheck`n      variant="ghost"
// @ts-nocheck`n      size="icon"
// @ts-nocheck`n      data-day={day.date.toLocaleDateString(locale?.code)}
// @ts-nocheck`n      data-selected-single={
// @ts-nocheck`n        modifiers.selected &&
// @ts-nocheck`n        !modifiers.range_start &&
// @ts-nocheck`n        !modifiers.range_end &&
// @ts-nocheck`n        !modifiers.range_middle
// @ts-nocheck`n      }
// @ts-nocheck`n      data-range-start={modifiers.range_start}
// @ts-nocheck`n      data-range-end={modifiers.range_end}
// @ts-nocheck`n      data-range-middle={modifiers.range_middle}
// @ts-nocheck`n      className={cn(
// @ts-nocheck`n        "relative isolate z-10 flex aspect-square size-auto w-full min-w-(--cell-size) flex-col gap-1 border-0 leading-none font-normal group-data-[focused=true]/day:relative group-data-[focused=true]/day:z-10 group-data-[focused=true]/day:border-ring group-data-[focused=true]/day:ring-[3px] group-data-[focused=true]/day:ring-ring/50 data-[range-end=true]:rounded-(--cell-radius) data-[range-end=true]:rounded-r-(--cell-radius) data-[range-end=true]:bg-primary data-[range-end=true]:text-primary-foreground data-[range-middle=true]:rounded-none data-[range-middle=true]:bg-muted data-[range-middle=true]:text-foreground data-[range-start=true]:rounded-(--cell-radius) data-[range-start=true]:rounded-l-(--cell-radius) data-[range-start=true]:bg-primary data-[range-start=true]:text-primary-foreground data-[selected-single=true]:bg-primary data-[selected-single=true]:text-primary-foreground dark:hover:text-foreground [&>span]:text-xs [&>span]:opacity-70",
// @ts-nocheck`n        defaultClassNames.day,
// @ts-nocheck`n        className
// @ts-nocheck`n      )}
// @ts-nocheck`n      {...props}
// @ts-nocheck`n    />
// @ts-nocheck`n  )
// @ts-nocheck`n}
// @ts-nocheck`n
// @ts-nocheck`nexport { Calendar, CalendarDayButton }
