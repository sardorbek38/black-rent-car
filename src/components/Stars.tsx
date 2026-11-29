import { Icon } from "./Icon";

export function Stars({ value, className = "" }: { value: number; className?: string }) {
  return (
    <span className={`inline-flex text-gold ${className}`} aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name={value >= i - 0.25 ? "star" : value >= i - 0.75 ? "star_half" : "star"} fill={value >= i - 0.75} className={`!text-[18px] ${value >= i - 0.75 ? "" : "opacity-30"}`} />
      ))}
    </span>
  );
}
