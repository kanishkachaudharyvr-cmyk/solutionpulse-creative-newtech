/// <reference types="vite/client" />

declare module 'lucide-react' {
  import type { ComponentType, SVGProps } from 'react';
  export type LucideProps = SVGProps<SVGSVGElement> & {
    size?: string | number;
    strokeWidth?: string | number;
  };
  export type LucideIcon = ComponentType<LucideProps>;
  export const Activity: LucideIcon;
  export const AlertCircle: LucideIcon;
  export const AlertOctagon: LucideIcon;
  export const AlertTriangle: LucideIcon;
  export const ArrowRightLeft: LucideIcon;
  export const BarChart3: LucideIcon;
  export const Briefcase: LucideIcon;
  export const Building2: LucideIcon;
  export const CheckCircle2: LucideIcon;
  export const ClipboardList: LucideIcon;
  export const Clock: LucideIcon;
  export const Compass: LucideIcon;
  export const Cpu: LucideIcon;
  export const Database: LucideIcon;
  export const FileCheck2: LucideIcon;
  export const FileText: LucideIcon;
  export const Filter: LucideIcon;
  export const GitBranch: LucideIcon;
  export const HelpCircle: LucideIcon;
  export const Layers: LucideIcon;
  export const Lock: LucideIcon;
  export const PlayCircle: LucideIcon;
  export const PlusCircle: LucideIcon;
  export const Shield: LucideIcon;
  export const ShieldAlert: LucideIcon;
  export const ShieldCheck: LucideIcon;
  export const SlidersHorizontal: LucideIcon;
  export const Sparkles: LucideIcon;
  export const TrendingUp: LucideIcon;
  export const UserCheck: LucideIcon;
  export const Users: LucideIcon;
  export const X: LucideIcon;
}
