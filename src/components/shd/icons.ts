import type { ComponentType, SVGProps } from "react";

/**
 * Icon adapter: the interface uses Tabler icons under the names it already
 * speaks, so the library lives in one file. Tabler draws on a 24px grid with
 * a 2px stroke; call sites size with CSS and never change the stroke.
 */
export type LucideIcon = ComponentType<
  SVGProps<SVGSVGElement> & { size?: number | string; stroke?: number }
>;

export {
  IconActivity as Activity,
  IconAdjustmentsHorizontal as SlidersHorizontal,
  IconAlertOctagon as OctagonXIcon,
  IconAlertTriangle as TriangleAlertIcon,
  IconArchive as Archive,
  IconArrowRight as ArrowRight,
  IconBan as Ban,
  IconBell as Siren,
  IconBiohazard as Biohazard,
  IconBook as BookOpen,
  IconCheck as CheckIcon,
  IconChevronDown as ChevronDownIcon,
  IconChevronLeft as ChevronLeft,
  IconChevronLeft as ChevronLeftIcon,
  IconChevronRight as ChevronRight,
  IconChevronRight as ChevronRightIcon,
  IconChevronUp as ChevronUpIcon,
  IconCircleCheck as CircleCheckIcon,
  IconCopy as Copy,
  IconCrosshair as Crosshair,
  IconDatabase as Database,
  IconDots as MoreHorizontal,
  IconDownload as Download,
  IconFlask as FlaskConical,
  IconGitCompare as GitCompareArrows,
  IconInfoCircle as InfoIcon,
  IconListCheck as ListChecks,
  IconLoader2 as Loader2Icon,
  IconMap as Map,
  IconMaximize as Maximize,
  IconMinimize as Minimize,
  IconMinus as Minus,
  IconPlayerPause as Pause,
  IconPlayerPlay as Play,
  IconPlayerSkipBack as SkipBack,
  IconPlayerSkipForward as SkipForward,
  IconPlus as Plus,
  IconRadar as Radar,
  IconRadio as Radio,
  IconScan as Scan,
  IconShare as Share2,
  IconSum as Sigma,
  IconTrash as Trash2,
  IconX as X,
} from "@tabler/icons-react";
