import {
  AirVent, Bike, Car, Cog, Droplets, Hammer, Monitor, Plug, Scissors, Shield,
  Smartphone, Sparkles, Sun, Tractor, WashingMachine, Wrench, Zap, CircleHelp,
} from "lucide-react";

const ICONS = {
  "air-vent": AirVent, bike: Bike, car: Car, cog: Cog, droplets: Droplets, hammer: Hammer,
  monitor: Monitor, plug: Plug, scissors: Scissors, shield: Shield, smartphone: Smartphone,
  sparkles: Sparkles, sun: Sun, tractor: Tractor, "washing-machine": WashingMachine,
  wrench: Wrench, zap: Zap,
};

export default function CategoryIcon({ name, className = "h-5 w-5" }) {
  const Icon = ICONS[name] || CircleHelp;
  return <Icon aria-hidden="true" className={className} />;
}
