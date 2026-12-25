import React from 'react';
import {
  Code2,
  Cpu,
  Film,
  Footprints,
  Gamepad2,
  Gem,
  Globe,
  GraduationCap,
  Plane,
  Shirt,
  ShoppingBasket,
  Sparkles,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  Shirt,
  Cpu,
  Footprints,
  Gem,
  Sparkles,
  ShoppingBasket,
  GraduationCap,
  Code2,
  Gamepad2,
  Plane,
  UtensilsCrossed,
  Film,
  Globe,
};

interface CategoryIconProps {
  name: string;
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  name,
  className = 'w-5 h-5',
}) => {
  const Icon = ICON_MAP[name] ?? Globe;
  return <Icon className={className} aria-hidden="true" />;
};
