import Link from 'next/link';
import PixelSnow from '@/components/PixelSnow';

function ReactLogo({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="-11.5 -10.23174 23 20.46348"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <circle cx="0" cy="0" r="2.05" fill="currentColor" />
      <g stroke="currentColor" fill="none" strokeWidth="1.2">
        <ellipse rx="11" ry="4.2" />
        <ellipse rx="11" ry="4.2" transform="rotate(60)" />
        <ellipse rx="11" ry="4.2" transform="rotate(120)" />
      </g>
    </svg>
  );
}

export default function Home() {
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-black">
      <PixelSnow
        color="#ffffff"
        flakeSize={0.01}
        minFlakeSize={1.25}
        pixelResolution={200}
        speed={1.25}
        density={0.3}
        direction={125}
        brightness={1}
      />

      <div className="relative z-10 flex min-h-screen flex-col px-4 pb-16 pt-6 sm:px-6 md:px-10">
        <header className="mx-auto w-full max-w-5xl">
          <nav className="flex items-center justify-between gap-4 rounded-full border border-white/10 bg-zinc-900/60 px-4 py-2.5 backdrop-blur-md sm:px-5">
            <Link href="/" className="flex items-center gap-2 text-white">
              <ReactLogo className="h-7 w-7 shrink-0 text-white" />
              <span className="text-base font-semibold tracking-tight">nocst</span>
            </Link>
            <div className="flex items-center gap-4 sm:gap-6">
              <a
                href="#features"
                className="hidden text-sm text-zinc-400 transition-colors hover:text-white sm:inline"
              >
                Features
              </a>
              <a
                href="#about"
                className="hidden text-sm text-zinc-400 transition-colors hover:text-white sm:inline"
              >
                About
              </a>
              <Link
                href="/ontologies"
                className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black transition-colors hover:bg-zinc-200"
              >
                进入控制台
              </Link>
            </div>
          </nav>
        </header>

        <main className="mx-auto flex flex-1 w-full max-w-5xl flex-col items-center justify-center px-2 text-center">
          <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-white/10 bg-zinc-900/50 py-1 pl-1 pr-4 backdrop-blur-sm">
            <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-black">
              NEW
            </span>
            <span className="text-sm text-zinc-400">本体 → Skills + MCP</span>
          </div>

          <h1 className="max-w-4xl text-4xl font-bold leading-[1.1] tracking-tight text-white sm:text-5xl md:text-6xl lg:text-7xl">
            构建你的知识本体
            <br />
            一键发布为 Skills + MCP
          </h1>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/ontologies"
              className="rounded-lg bg-white px-6 py-2.5 text-sm font-medium text-black transition-colors hover:bg-zinc-200"
            >
              开始创建本体
            </Link>
            <a
              href="#learn-more"
              className="rounded-lg border border-zinc-700 bg-zinc-950/50 px-6 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white"
            >
              Learn more
            </a>
          </div>
        </main>
      </div>
    </div>
  );
}
