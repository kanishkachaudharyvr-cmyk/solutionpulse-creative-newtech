import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  CheckCircle2,
  Cpu,
  Database,
  FlaskConical,
  Gauge,
  Layers,
  Lock,
  Menu,
  Network,
  PlayCircle,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  ACCOUNTS,
  CONTRACTS,
  ORDER_LINES,
  PRODUCT_CATALOG,
  SOLUTION_BLUEPRINTS,
} from '../data/seed';
import { computeInstalledBase } from '../engine/installedBase';
import { buildSolutionOpportunityGraph } from '../engine/solutionGraph';
import {
  COMMERCIAL_SCENARIO_PRESETS,
  computeCommercialImpact,
} from '../engine/commercialImpact';
import { formatInrCompact } from '../engine/formatters';
import { LineShadowText } from './ui/LineShadowText';
import { ShimmerButton } from './ui/ShimmerButton';

interface LandingPageProps {
  onLaunchPlatform: () => void;
  onStartJuryDemo: () => void;
  onOpenLabTab: () => void;
  onOpenPilotTab: () => void;
}

interface WaveThreadSpec {
  id: string;
  d: string;
  stroke: string;
  width: string;
  opacity: string;
  r: string;
  pulseFill: string;
  dur: string;
}

// 36 glowing orange Bezier wave paths preserved directly from project.zip hero canvas
const WAVE_THREADS: WaveThreadSpec[] = [
  { id: 'thread1', d: 'M50 720 Q200 590 350 540 Q500 490 650 520 Q800 550 950 460 Q1100 370 1200 340', stroke: 'url(#threadFade1)', width: '0.8', opacity: '0.8', r: '2', pulseFill: 'url(#neonPulse1)', dur: '4s' },
  { id: 'thread2', d: 'M80 730 Q250 620 400 570 Q550 520 700 550 Q850 580 1000 490 Q1150 400 1300 370', stroke: 'url(#threadFade2)', width: '1.5', opacity: '0.7', r: '3', pulseFill: 'url(#neonPulse2)', dur: '5s' },
  { id: 'thread3', d: 'M20 710 Q180 580 320 530 Q460 480 600 510 Q740 540 880 450 Q1020 360 1200 330', stroke: 'url(#threadFade3)', width: '1.2', opacity: '0.8', r: '2.5', pulseFill: 'url(#neonPulse1)', dur: '4.5s' },
  { id: 'thread4', d: 'M120 740 Q280 640 450 590 Q620 540 770 570 Q920 600 1070 510 Q1220 420 1350 390', stroke: 'url(#threadFade1)', width: '0.6', opacity: '0.6', r: '1.5', pulseFill: 'url(#neonPulse3)', dur: '5.5s' },
  { id: 'thread5', d: 'M60 725 Q220 600 380 550 Q540 500 680 530 Q820 560 960 470 Q1100 380 1280 350', stroke: 'url(#threadFade2)', width: '1.0', opacity: '0.7', r: '2.2', pulseFill: 'url(#neonPulse2)', dur: '4.2s' },
  { id: 'thread6', d: 'M150 735 Q300 660 480 610 Q660 560 800 590 Q940 620 1080 530 Q1220 440 1400 410', stroke: 'url(#threadFade3)', width: '1.3', opacity: '0.6', r: '2.8', pulseFill: 'url(#neonPulse1)', dur: '5.2s' },
  { id: 'thread7', d: 'M40 715 Q190 585 340 535 Q490 485 630 515 Q770 545 910 455 Q1050 365 1250 335', stroke: 'url(#threadFade1)', width: '0.9', opacity: '0.8', r: '2', pulseFill: 'url(#neonPulse3)', dur: '4.8s' },
  { id: 'thread8', d: 'M100 728 Q260 630 420 580 Q580 530 720 560 Q860 590 1000 500 Q1140 410 1320 380', stroke: 'url(#threadFade2)', width: '1.4', opacity: '0.7', r: '3', pulseFill: 'url(#neonPulse2)', dur: '5.8s' },
  { id: 'thread9', d: 'M30 722 Q170 595 310 545 Q450 495 590 525 Q730 555 870 465 Q1010 375 1180 345', stroke: 'url(#threadFade3)', width: '0.5', opacity: '0.6', r: '1.2', pulseFill: 'url(#neonPulse1)', dur: '6s' },
  { id: 'thread10', d: 'M90 732 Q240 625 390 575 Q540 525 680 555 Q820 585 960 495 Q1100 405 1300 375', stroke: 'url(#threadFade1)', width: '1.1', opacity: '0.8', r: '2.5', pulseFill: 'url(#neonPulse3)', dur: '4.3s' },
  { id: 'thread11', d: 'M70 727 Q210 605 360 555 Q510 505 650 535 Q790 565 930 475 Q1070 385 1260 355', stroke: 'url(#threadFade2)', width: '0.4', opacity: '0.5', r: '1', pulseFill: 'url(#neonPulse2)', dur: '5.7s' },
  { id: 'thread12', d: 'M110 738 Q270 645 430 595 Q590 545 730 575 Q870 605 1010 515 Q1150 425 1380 395', stroke: 'url(#threadFade3)', width: '1.5', opacity: '0.7', r: '3.2', pulseFill: 'url(#neonPulse1)', dur: '4.7s' },
  { id: 'thread13', d: 'M45 718 Q185 588 325 538 Q465 488 605 518 Q745 548 885 458 Q1025 368 1220 338', stroke: 'url(#threadFade1)', width: '0.7', opacity: '0.6', r: '1.8', pulseFill: 'url(#neonPulse3)', dur: '5.3s' },
  { id: 'thread14', d: 'M130 721 Q290 630 460 580 Q630 530 770 560 Q910 590 1050 500 Q1190 410 1350 380', stroke: 'url(#threadFade2)', width: '1.0', opacity: '0.8', r: '2.3', pulseFill: 'url(#neonPulse2)', dur: '4.9s' },
  { id: 'thread15', d: 'M25 713 Q165 583 305 533 Q445 483 585 513 Q725 543 865 453 Q1005 363 1200 333', stroke: 'url(#threadFade3)', width: '0.3', opacity: '0.4', r: '0.8', pulseFill: 'url(#neonPulse1)', dur: '6.2s' },
  { id: 'thread16', d: 'M85 719 Q235 605 385 555 Q535 505 675 535 Q815 565 955 475 Q1095 385 1320 355', stroke: 'url(#threadFade1)', width: '1.5', opacity: '0.9', r: '3.2', pulseFill: 'url(#neonPulse2)', dur: '4.1s' },
  { id: 'thread17', d: 'M50 720 Q180 660 320 620 Q460 580 600 600 Q740 620 880 560 Q1020 500 1200 340', stroke: 'url(#threadFade2)', width: '0.6', opacity: '0.5', r: '1.5', pulseFill: 'url(#neonPulse1)', dur: '5.1s' },
  { id: 'thread18', d: 'M50 720 Q200 680 350 640 Q500 600 650 620 Q800 640 950 580 Q1100 520 1200 340', stroke: 'url(#threadFade3)', width: '1.2', opacity: '0.7', r: '2.8', pulseFill: 'url(#neonPulse2)', dur: '4.6s' },
  { id: 'thread19', d: 'M50 720 Q160 670 280 630 Q400 590 540 610 Q680 630 820 570 Q960 510 1200 340', stroke: 'url(#threadFade1)', width: '0.8', opacity: '0.6', r: '2', pulseFill: 'url(#neonPulse3)', dur: '5.4s' },
  { id: 'thread20', d: 'M50 720 Q220 690 380 650 Q540 610 680 630 Q820 650 960 590 Q1100 530 1200 340', stroke: 'url(#threadFade2)', width: '1.4', opacity: '0.8', r: '3', pulseFill: 'url(#neonPulse1)', dur: '4.4s' },
  { id: 'thread21', d: 'M50 720 Q170 675 300 635 Q430 595 570 615 Q710 635 850 575 Q990 515 1200 340', stroke: 'url(#threadFade3)', width: '0.5', opacity: '0.4', r: '1.2', pulseFill: 'url(#neonPulse2)', dur: '5.9s' },
  { id: 'thread22', d: 'M50 720 Q190 745 340 705 Q490 665 630 685 Q770 705 910 645 Q1050 585 1200 340', stroke: 'url(#threadFade1)', width: '1.1', opacity: '0.7', r: '2.5', pulseFill: 'url(#neonPulse3)', dur: '4.8s' },
  { id: 'thread23', d: 'M50 720 Q150 725 270 685 Q390 645 530 665 Q670 685 810 625 Q950 565 1200 340', stroke: 'url(#threadFade2)', width: '0.9', opacity: '0.6', r: '2.2', pulseFill: 'url(#neonPulse1)', dur: '5.2s' },
  { id: 'thread24', d: 'M50 720 Q210 755 370 715 Q530 675 670 695 Q810 715 950 655 Q1090 595 1200 340', stroke: 'url(#threadFade3)', width: '1.3', opacity: '0.8', r: '2.9', pulseFill: 'url(#neonPulse2)', dur: '4.2s' },
  { id: 'thread25', d: 'M50 720 Q165 730 290 690 Q415 650 555 670 Q695 690 835 630 Q975 570 1200 340', stroke: 'url(#threadFade1)', width: '0.7', opacity: '0.5', r: '1.8', pulseFill: 'url(#neonPulse3)', dur: '5.6s' },
  { id: 'thread26', d: 'M50 720 Q230 760 390 720 Q550 680 690 700 Q830 720 970 660 Q1110 600 1200 340', stroke: 'url(#threadFade2)', width: '1.0', opacity: '0.7', r: '2.4', pulseFill: 'url(#neonPulse1)', dur: '4.7s' },
  { id: 'thread27', d: 'M50 720 Q175 740 310 700 Q445 660 585 680 Q725 700 865 640 Q1005 580 1200 340', stroke: 'url(#threadFade3)', width: '0.4', opacity: '0.4', r: '1', pulseFill: 'url(#neonPulse2)', dur: '6.1s' },
  { id: 'thread28', d: 'M50 720 Q195 750 350 710 Q505 670 645 690 Q785 710 925 650 Q1065 590 1200 340', stroke: 'url(#threadFade1)', width: '1.5', opacity: '0.9', r: '3.1', pulseFill: 'url(#neonPulse3)', dur: '4.3s' },
  { id: 'thread29', d: 'M50 720 Q155 735 285 695 Q415 655 555 675 Q695 695 835 635 Q975 575 1200 340', stroke: 'url(#threadFade2)', width: '0.8', opacity: '0.6', r: '2', pulseFill: 'url(#neonPulse1)', dur: '5.3s' },
  { id: 'thread30', d: 'M50 720 Q215 765 375 725 Q535 685 675 705 Q815 725 955 665 Q1095 605 1200 340', stroke: 'url(#threadFade3)', width: '1.2', opacity: '0.8', r: '2.7', pulseFill: 'url(#neonPulse2)', dur: '4.5s' },
  { id: 'thread31', d: 'M50 720 Q185 745 325 705 Q465 665 605 685 Q745 705 885 645 Q1025 585 1200 340', stroke: 'url(#threadFade1)', width: '0.6', opacity: '0.5', r: '1.5', pulseFill: 'url(#neonPulse3)', dur: '5.8s' },
  { id: 'thread32', d: 'M50 720 Q205 755 365 715 Q525 675 665 695 Q805 715 945 655 Q1085 595 1200 340', stroke: 'url(#threadFade2)', width: '1.4', opacity: '0.8', r: '3', pulseFill: 'url(#neonPulse1)', dur: '4.1s' },
  { id: 'thread33', d: 'M50 720 Q160 730 295 690 Q430 650 570 670 Q710 690 850 630 Q990 570 1200 340', stroke: 'url(#threadFade3)', width: '0.9', opacity: '0.6', r: '2.1', pulseFill: 'url(#neonPulse2)', dur: '5.1s' },
  { id: 'thread34', d: 'M50 720 Q225 770 385 730 Q545 690 685 710 Q825 730 965 670 Q1105 610 1200 340', stroke: 'url(#threadFade1)', width: '1.1', opacity: '0.7', r: '2.6', pulseFill: 'url(#neonPulse3)', dur: '4.9s' },
  { id: 'thread35', d: 'M50 720 Q170 740 305 700 Q440 660 580 680 Q720 700 860 640 Q1000 580 1200 340', stroke: 'url(#threadFade2)', width: '0.3', opacity: '0.4', r: '0.8', pulseFill: 'url(#neonPulse1)', dur: '6.3s' },
  { id: 'thread36', d: 'M50 720 Q240 715 400 675 Q560 635 700 655 Q840 675 980 615 Q1120 555 1200 340', stroke: 'url(#threadFade3)', width: '1.5', opacity: '0.9', r: '3.2', pulseFill: 'url(#neonPulse2)', dur: '4.0s' },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onLaunchPlatform,
  onStartJuryDemo,
  onOpenLabTab,
  onOpenPilotTab,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [graphAccountId, setGraphAccountId] = useState<string>('ACC-001');
  const [graphBlueprintId, setGraphBlueprintId] = useState<string>('BP-01');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('ZTNA-GATEWAY-100');

  const graphAccount =
    ACCOUNTS.find((a) => a.id === graphAccountId) ?? ACCOUNTS[0];
  const graphBlueprint =
    SOLUTION_BLUEPRINTS.find((b) => b.id === graphBlueprintId) ??
    SOLUTION_BLUEPRINTS[0];

  const domainGraph = useMemo(() => {
    const installed = computeInstalledBase(
      graphAccount,
      ORDER_LINES,
      CONTRACTS,
      PRODUCT_CATALOG,
    );
    const full = buildSolutionOpportunityGraph(
      [graphBlueprint],
      PRODUCT_CATALOG,
      graphAccount,
      installed,
    );
    const bpSkuSet = new Set(
      graphBlueprint.slots.flatMap((s) => [s.primarySku, ...s.alternativeSkus]),
    );
    const nodes = full.nodes.filter(
      (n) =>
        n.kind === 'ACCOUNT' ||
        n.kind === 'BLUEPRINT' ||
        bpSkuSet.has(n.id),
    );
    const nodeIds = new Set(nodes.map((n) => n.id));
    const edges = full.edges.filter(
      (e) => nodeIds.has(e.source) && nodeIds.has(e.target),
    );
    return { nodes, edges };
  }, [graphAccount, graphBlueprint]);

  const baseImpact = useMemo(
    () => computeCommercialImpact(COMMERCIAL_SCENARIO_PRESETS.Base, 'Base'),
    [],
  );

  const selectedNode =
    domainGraph.nodes.find((n) => n.id === selectedNodeId) ??
    domainGraph.nodes[0];

  const connectedEdges = domainGraph.edges.filter(
    (e) => e.source === selectedNode?.id || e.target === selectedNode?.id,
  );

  return (
    <div className="min-h-screen bg-black text-white selection:bg-orange-500/30 selection:text-orange-100">
      {/* HERO FOLD — Faithful project.zip black canvas + 36 animated neon orange wave threads */}
      <div className="relative min-h-screen overflow-hidden bg-black">
        {/* Flowing wave rays SVG overlay */}
        <div className="pointer-events-none absolute inset-0">
          <svg
            className="absolute inset-0 h-full w-full"
            viewBox="0 0 1200 800"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <radialGradient id="neonPulse1" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(255,255,255,1)" />
                <stop offset="30%" stopColor="rgba(251,146,60,1)" />
                <stop offset="70%" stopColor="rgba(249,115,22,0.8)" />
                <stop offset="100%" stopColor="rgba(249,115,22,0)" />
              </radialGradient>
              <radialGradient id="neonPulse2" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.9)" />
                <stop offset="25%" stopColor="rgba(251,146,60,0.9)" />
                <stop offset="60%" stopColor="rgba(234,88,12,0.7)" />
                <stop offset="100%" stopColor="rgba(234,88,12,0)" />
              </radialGradient>
              <radialGradient id="neonPulse3" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(255,255,255,1)" />
                <stop offset="35%" stopColor="rgba(251,146,60,1)" />
                <stop offset="75%" stopColor="rgba(234,88,12,0.6)" />
                <stop offset="100%" stopColor="rgba(234,88,12,0)" />
              </radialGradient>
              <radialGradient id="heroTextBg" cx="30%" cy="50%" r="70%">
                <stop offset="0%" stopColor="rgba(249,115,22,0.18)" />
                <stop offset="40%" stopColor="rgba(251,146,60,0.09)" />
                <stop offset="80%" stopColor="rgba(234,88,12,0.05)" />
                <stop offset="100%" stopColor="rgba(0,0,0,0)" />
              </radialGradient>
              <filter id="heroTextBlur" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="12" result="blur" />
                <feTurbulence baseFrequency="0.7" numOctaves="4" result="noise" />
                <feColorMatrix in="noise" type="saturate" values="0" result="monoNoise" />
                <feComponentTransfer in="monoNoise" result="alphaAdjustedNoise">
                  <feFuncA type="discrete" tableValues="0.03 0.06 0.09 0.12" />
                </feComponentTransfer>
                <feBlend in="blur" in2="alphaAdjustedNoise" mode="multiply" result="noisyBlur" />
                <feMerge>
                  <feMergeNode in="noisyBlur" />
                </feMerge>
              </filter>
              <linearGradient id="threadFade1" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(0,0,0,1)" />
                <stop offset="15%" stopColor="rgba(249,115,22,0.8)" />
                <stop offset="85%" stopColor="rgba(249,115,22,0.8)" />
                <stop offset="100%" stopColor="rgba(0,0,0,1)" />
              </linearGradient>
              <linearGradient id="threadFade2" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(0,0,0,1)" />
                <stop offset="12%" stopColor="rgba(251,146,60,0.7)" />
                <stop offset="88%" stopColor="rgba(251,146,60,0.7)" />
                <stop offset="100%" stopColor="rgba(0,0,0,1)" />
              </linearGradient>
              <linearGradient id="threadFade3" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(0,0,0,1)" />
                <stop offset="18%" stopColor="rgba(234,88,12,0.8)" />
                <stop offset="82%" stopColor="rgba(234,88,12,0.8)" />
                <stop offset="100%" stopColor="rgba(0,0,0,1)" />
              </linearGradient>
              <filter id="neonGlow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="2" result="coloredBlur" />
                <feMerge>
                  <feMergeNode in="coloredBlur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <g>
              <ellipse cx="300" cy="350" rx="400" ry="200" fill="url(#heroTextBg)" filter="url(#heroTextBlur)" opacity="0.65" />
              <ellipse cx="350" cy="320" rx="500" ry="250" fill="url(#heroTextBg)" filter="url(#heroTextBlur)" opacity="0.4" />
              <ellipse cx="400" cy="300" rx="600" ry="300" fill="url(#heroTextBg)" filter="url(#heroTextBlur)" opacity="0.2" />

              {WAVE_THREADS.map((t) => (
                <React.Fragment key={t.id}>
                  <path
                    id={t.id}
                    d={t.d}
                    stroke={t.stroke}
                    strokeWidth={t.width}
                    fill="none"
                    opacity={t.opacity}
                  />
                  <circle r={t.r} fill={t.pulseFill} opacity="1" filter="url(#neonGlow)">
                    <animateMotion dur={t.dur} repeatCount="indefinite">
                      <mpath href={`#${t.id}`} />
                    </animateMotion>
                  </circle>
                </React.Fragment>
              ))}
            </g>
          </svg>
        </div>

        {/* Header Navigation (project.zip layout) */}
        <header className="relative z-20 flex items-center justify-between px-4 py-4 sm:px-6 lg:px-12">
          <div className="flex items-center gap-3 pl-1 sm:pl-4 lg:pl-8">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-orange-500/40 bg-orange-500/15 text-orange-400">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
                Solution<span className="text-orange-400">Pulse</span>
              </span>
              <div className="hidden text-[10px] font-semibold tracking-wider text-white/50 uppercase sm:block">
                PS-1 · Beyond Distribution
              </div>
            </div>
          </div>

          <nav className="hidden items-center space-x-6 lg:space-x-8 md:flex" aria-label="Landing navigation">
            <a href="#graph-explorer" className="text-sm text-white/80 transition-colors hover:text-white lg:text-base">
              Solution Graph
            </a>
            <a href="#architecture" className="text-sm text-white/80 transition-colors hover:text-white lg:text-base">
              3-Layer Engine
            </a>
            <button
              type="button"
              onClick={onOpenLabTab}
              className="text-sm text-white/80 transition-colors hover:text-white lg:text-base"
            >
              Rejection Lab &amp; 12k Scale
            </button>
            <button
              type="button"
              onClick={onOpenPilotTab}
              className="text-sm text-white/80 transition-colors hover:text-white lg:text-base"
            >
              6-Month Pilot
            </button>
          </nav>

          {/* Mobile menu button */}
          <button
            type="button"
            aria-label="Toggle mobile menu"
            className="p-2 text-white md:hidden"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>

          <div className="hidden items-center gap-2.5 md:flex">
            <button
              type="button"
              onClick={onStartJuryDemo}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 lg:text-sm"
            >
              <PlayCircle className="h-4 w-4 text-orange-400" />
              Jury Demo
            </button>
            <ShimmerButton
              onClick={onLaunchPlatform}
              background="#f97316"
              borderRadius="12px"
              className="px-4 py-2 text-xs font-semibold shadow-lg lg:px-6 lg:text-sm"
            >
              Launch Platform
              <ArrowRight className="h-4 w-4" />
            </ShimmerButton>
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="absolute top-16 right-0 left-0 z-30 border-b border-white/10 bg-black/95 backdrop-blur-sm md:hidden">
            <nav className="flex flex-col space-y-4 px-6 py-6">
              <a
                href="#graph-explorer"
                onClick={() => setMobileMenuOpen(false)}
                className="text-white/80 transition-colors hover:text-white"
              >
                Solution Graph
              </a>
              <a
                href="#architecture"
                onClick={() => setMobileMenuOpen(false)}
                className="text-white/80 transition-colors hover:text-white"
              >
                3-Layer Engine
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenLabTab();
                }}
                className="text-left text-white/80 transition-colors hover:text-white"
              >
                Rejection Lab &amp; 12k Scale
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenPilotTab();
                }}
                className="text-left text-white/80 transition-colors hover:text-white"
              >
                6-Month Pilot &amp; Governance
              </button>
              <div className="flex flex-wrap gap-2.5 pt-2">
                <ShimmerButton
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onLaunchPlatform();
                  }}
                  background="#f97316"
                  borderRadius="12px"
                  className="px-5 py-2.5 text-sm font-medium shadow-lg"
                >
                  Launch Platform
                </ShimmerButton>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onStartJuryDemo();
                  }}
                  className="rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Jury Demo
                </button>
              </div>
            </nav>
          </div>
        )}

        {/* Main Hero Content — Faithful project.zip typography & CTA placement */}
        <main className="relative z-10 flex min-h-[calc(100vh-80px)] max-w-6xl flex-col items-start justify-center px-6 pt-4 sm:px-12 lg:px-20">
          {/* Top Hackathon Badge */}
          <div className="mb-5 sm:mb-7">
            <div className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3.5 py-2 backdrop-blur-sm sm:px-4">
              <span className="text-[11px] font-semibold tracking-wider text-white uppercase sm:text-xs">
                CREATIVE NEWTECH LIMITED × E-CELL, IIT BOMBAY · PS-1
              </span>
            </div>
          </div>

          <h1 className="font-display mb-5 text-4xl leading-[1.05] font-bold tracking-tight text-balance text-white sm:mb-6 sm:text-5xl md:text-6xl lg:text-7xl xl:text-[84px]">
            Turn every relationship
            <br />
            into{' '}
            <LineShadowText className="whitespace-nowrap italic font-light text-orange-400" shadowColor="white">
              Growth
            </LineShadowText>
          </h1>

          <p className="mb-7 max-w-2xl text-sm leading-relaxed text-pretty text-white/75 sm:mb-9 sm:text-lg lg:text-xl">
            Discover untapped opportunities. Sell integrated solutions. Grow recurring
            revenue. Without proportionally increasing sales headcount.
          </p>

          <div className="flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={onLaunchPlatform}
              className="group relative flex items-center gap-2 rounded-lg border border-orange-400/30 bg-gradient-to-r from-orange-500 to-orange-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-orange-500/25 backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:scale-105 hover:from-orange-600 hover:to-orange-700 hover:shadow-xl hover:shadow-orange-500/40 sm:px-8 sm:py-3.5 sm:text-base"
            >
              Launch Intelligence Platform
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1 group-hover:-rotate-12 sm:h-5 sm:w-5" />
            </button>

            <button
              type="button"
              onClick={onStartJuryDemo}
              className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-sm transition hover:border-orange-400/50 hover:bg-white/15 sm:py-3.5 sm:text-base"
            >
              <Award className="h-4 w-4 text-orange-400" />
              Start Guided Jury Demo
            </button>

            <a
              href="#graph-explorer"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white/75 transition hover:text-orange-400"
            >
              Explore Technology ↓
            </a>
          </div>

          {/* Factual Evidence Strip */}
          <div className="mt-10 grid w-full max-w-2xl grid-cols-3 gap-4 border-t border-white/15 pt-6">
            <div>
              <div className="font-mono text-base font-bold text-white sm:text-xl">
                15 / 6 / 26
              </div>
              <div className="text-[11px] text-white/60">
                Synthetic Accounts · BPs · SKUs
              </div>
            </div>
            <div>
              <div className="font-mono text-base font-bold text-orange-400 sm:text-xl">
                4,191 acc/s
              </div>
              <div className="text-[11px] text-white/60">
                12,000 × 18 BPs in ~2.86s
              </div>
            </div>
            <div>
              <div className="font-mono text-base font-bold text-emerald-400 sm:text-xl">
                6 Hard Gates
              </div>
              <div className="text-[11px] text-white/60">
                Pre-Ranking Margin &amp; Compat
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* BELOW FOLD — Interactive Domain-Derived Solution Graph & Evidence Hub (styled natively in project.zip Black + Orange Glass aesthetic) */}
      <div className="relative z-10 mx-auto max-w-[1320px] px-5 sm:px-8">
        <section id="graph-explorer" className="border-t border-white/10 py-14">
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="text-xs font-bold tracking-widest text-orange-400 uppercase">
                Domain-Derived Intelligence Graph
              </div>
              <h2 className="font-display mt-2 text-2xl font-bold text-white sm:text-3xl">
                Connect Isolated SKU Orders into Integrated Solutions
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/70">
                Select any synthetic account and solution blueprint below to inspect live
                dependency relationships (<code className="text-orange-300">requires</code>,{' '}
                <code className="text-orange-300">complements</code>,{' '}
                <code className="text-orange-300">enables_service</code>,{' '}
                <code className="text-orange-300">owns</code>) computed straight from{' '}
                <code className="font-mono text-xs text-white/80">PRODUCT_CATALOG</code> and{' '}
                <code className="font-mono text-xs text-white/80">SOLUTION_BLUEPRINTS</code>.
              </p>

              <div className="mt-5 flex flex-col gap-3">
                <select
                  aria-label="Graph sample account"
                  value={graphAccountId}
                  onChange={(e) => setGraphAccountId(e.target.value)}
                  className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-white focus:border-orange-500 focus:outline-none"
                >
                  {ACCOUNTS.slice(0, 6).map((a) => (
                    <option key={a.id} value={a.id} className="bg-black text-white">
                      {a.name} ({a.segment})
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Graph solution blueprint"
                  value={graphBlueprintId}
                  onChange={(e) => setGraphBlueprintId(e.target.value)}
                  className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-white focus:border-orange-500 focus:outline-none"
                >
                  {SOLUTION_BLUEPRINTS.map((bp) => (
                    <option key={bp.id} value={bp.id} className="bg-black text-white">
                      {bp.id}: {bp.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-2xl border border-white/15 bg-[#0b0b0b] p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <Network className="h-4 w-4 text-orange-400" />
                  <span className="text-xs font-bold tracking-wide text-white uppercase">
                    Interactive Graph Nodes &amp; Relations
                  </span>
                </div>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[10px] text-orange-300">
                  {domainGraph.nodes.length} Nodes · {domainGraph.edges.length} Edges
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {domainGraph.nodes.map((node) => {
                  const active = selectedNode?.id === node.id;
                  const badgeCls =
                    node.kind === 'ACCOUNT'
                      ? 'border-orange-500/40 bg-orange-500/10 text-orange-200'
                      : node.kind === 'BLUEPRINT'
                        ? 'border-white/25 bg-white/10 text-white'
                        : node.status === 'OWNED' || node.status === 'ACTIVE_CONTRACT'
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                          : node.status === 'EXPIRING'
                            ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                            : 'border-white/10 bg-white/5 text-white/85';
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedNodeId(node.id)}
                      className={`rounded-xl border p-2.5 text-left transition ${badgeCls} ${
                        active ? 'ring-2 ring-orange-500' : 'hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase opacity-80">
                        <span>{node.kind}</span>
                        {node.status && <span>{node.status}</span>}
                      </div>
                      <div className="mt-1 truncate font-mono text-xs font-bold">
                        {node.label}
                      </div>
                      <div className="mt-0.5 truncate text-[10px] opacity-70">
                        {node.sublabel}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 rounded-xl border border-white/10 bg-black/80 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white/80">
                    Edges for{' '}
                    <span className="font-mono text-orange-400">
                      {selectedNode?.label}
                    </span>
                  </span>
                  <span className="text-[10px] text-white/40">
                    Click node to inspect
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {connectedEdges.slice(0, 6).map((edge) => (
                    <span
                      key={edge.id}
                      className="rounded-md border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-white/80"
                    >
                      {edge.source} →{' '}
                      <span className="font-bold text-orange-400">
                        [{edge.relation}]
                      </span>{' '}
                      → {edge.target}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: THREE-LAYER ARCHITECTURE */}
        <section id="architecture" className="border-t border-white/10 py-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-xs font-bold tracking-widest text-orange-400 uppercase">
                Why Conventional CRM Falls Short
              </div>
              <h2 className="font-display mt-1 text-2xl font-bold text-white sm:text-3xl">
                Three-Layer Explainable Architecture for B2B Distribution
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenLabTab}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-400 hover:text-orange-300"
            >
              Inspect Rejection Lab &amp; Weights
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                icon: Lock,
                title: 'Layer 1 · Hard Guardrails First',
                desc: 'Compatibility prerequisites, customer segment fit, active contract exclusion, data freshness, customer objections, and a configurable Gross-Margin Floor (14%) run pre-ranking and cannot be overridden by score.',
              },
              {
                icon: Database,
                title: 'Layer 2 · Bayesian Cohort Evidence',
                desc: 'Computes trailing-12M peer attach rates from traceable deployment records with Beta(2,2) smoothing and minimum cohort support (>=3), cleanly isolating UNKNOWN_DATA from true gaps.',
              },
              {
                icon: Cpu,
                title: 'Layer 3 · Explainable Ranking & Routing',
                desc: 'Decomposes 0-100 scores across blueprint fit, peer attach, recency, renewal, segment, margin, and interactions. Deduplicates across blueprints and caps queues at 5 active deals/rep.',
              },
            ].map((card) => (
              <div
                key={card.title}
                className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6 transition hover:border-orange-500/40"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400">
                  <card.icon className="h-5 w-5" />
                </div>
                <h3 className="font-display mt-4 text-base font-bold text-white">
                  {card.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-white/65">
                  {card.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 3: COMMERCIAL IMPACT & JURY EVIDENCE */}
        <section className="border-t border-white/10 py-14">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6 lg:col-span-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-wider text-orange-400 uppercase">
                  Illustrative 6-Month Pilot Model (Base Scenario)
                </span>
                <TrendingUp className="h-4 w-4 text-orange-400" />
              </div>
              <h3 className="font-display mt-2 text-xl font-bold text-white">
                Operating Leverage Without Proportional Headcount
              </h3>
              <p className="mt-1 text-xs text-white/60">
                Separates one-time hardware from 50%-prorated 6-month ARR recognition and annualized run-rate. Planning model only—never claimed as realized revenue.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <div className="text-[11px] text-white/60">Modeled 1-Time + 6M ARR</div>
                  <div className="mt-1 font-mono text-lg font-bold text-white">
                    {formatInrCompact(baseImpact.totalSixMonthRecognizedRevenueInr)}
                  </div>
                </div>
                <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-3">
                  <div className="text-[11px] text-orange-300">Annualized ARR Run-Rate</div>
                  <div className="mt-1 font-mono text-lg font-bold text-orange-300">
                    {formatInrCompact(baseImpact.incrementalAnnualizedArrInr)}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <div className="text-[11px] text-white/60">Net Contribution (After Costs)</div>
                  <div className="mt-1 font-mono text-lg font-bold text-emerald-400">
                    {formatInrCompact(baseImpact.netContributionAfterCostsInr)}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <div className="text-[11px] text-white/60">Closed-Revenue Lifecycle</div>
                  <div className="mt-1 text-[11px] font-bold text-white/90">
                    ASSIGNED → QUOTED → WON → INVOICE
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6 lg:col-span-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-wider text-orange-400 uppercase">
                  Jury Verification &amp; Evidence Hub
                </span>
                <Gauge className="h-4 w-4 text-orange-400" />
              </div>
              <h3 className="font-display mt-2 text-xl font-bold text-white">
                Engineered for Skeptical Technical &amp; Commercial Scrutiny
              </h3>

              <div className="mt-4 flex flex-col gap-2.5 text-xs">
                {[
                  {
                    icon: FlaskConical,
                    title: '9-Scenario Recommendation Rejection Lab',
                    desc: 'Live execution proving low-margin promo blocks, incompatible SKUs, active contracts, unknown data & capacity queue caps.',
                  },
                  {
                    icon: Layers,
                    title: 'Measured 12,000-Account Scale Benchmark',
                    desc: 'Deterministic seeded benchmark: 12,000 accounts × 18 blueprints scored in ~2.86s (~4,191 acc/s, P50 0.09ms).',
                  },
                  {
                    icon: ShieldCheck,
                    title: 'Six-Month Pilot Gates & DPDP Act 2023 Fit',
                    desc: 'Proposed +15% cross-sell, +10pp attach, ≥80% adoption, ≥95% SLA & completeness thresholds with Scale/Iterate/Stop gates.',
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3"
                  >
                    <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-orange-400" />
                    <div>
                      <div className="font-bold text-white">{item.title}</div>
                      <div className="mt-0.5 text-[11px] text-white/60">{item.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* FINAL CTA FOOTER */}
        <section className="mb-12 rounded-2xl border border-orange-500/30 bg-gradient-to-r from-[#111] via-[#1a0d05] to-[#111] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-orange-400">
                <CheckCircle2 className="h-4 w-4" />
                Zero Login Friction · Deterministic Offline Local Persistence Included
              </div>
              <h2 className="font-display mt-2 text-2xl font-bold text-white">
                Open the SolutionPulse Decision Cockpit
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-white/65">
                Disclaimer: Prototype runs strictly on synthetic B2B data and does not connect to
                Creative Newtech production ERP, CRM, or PII. Policy defaults (14% margin floor,
                70/30 split, 48h SLA) are proposed demonstration assumptions.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onStartJuryDemo}
                className="rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20"
              >
                Start Guided Jury Demo
              </button>
              <button
                type="button"
                onClick={onOpenPilotTab}
                className="rounded-xl border border-white/20 bg-black px-4 py-2.5 text-xs font-semibold text-white/80 hover:text-white"
              >
                Pilot &amp; Regulatory Fit
              </button>
              <ShimmerButton
                onClick={onLaunchPlatform}
                background="#f97316"
                borderRadius="12px"
                className="px-5 py-2.5 text-xs font-bold"
              >
                Launch Intelligence Platform
                <ArrowRight className="h-4 w-4" />
              </ShimmerButton>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
