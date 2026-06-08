"use client";

import { AnimatePresence, motion } from "framer-motion";
import { FolderKanban, X } from "lucide-react";
import { useState } from "react";
import PanelTitle from "@/components/hud/PanelTitle";
import ProgressBar from "@/components/hud/ProgressBar";

const projects = [
  { name: "FRIDAY AI OS", value: 82, color: "#f97316" },
  { name: "Suji", value: 58, color: "#60a5fa" },
  { name: "Health Admit Card App", value: 44, color: "#34d399" },
  { name: "Kaschai", value: 36, color: "#818cf8" },
  { name: "Cybersecurity Project", value: 67, color: "#fbbf24" },
];

function ProjectRow({ project }: { project: (typeof projects)[number] }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <FolderKanban size={14} className="shrink-0 text-[#ff7a18]" />
          <span className="truncate text-[12px] font-semibold uppercase tracking-[0.1em]">
            {project.name}
          </span>
        </div>
        <span className="text-[10px] font-bold tracking-[0.14em] text-[rgba(232,213,255,0.62)]">
          {project.value}%
        </span>
      </div>
      <ProgressBar value={project.value} color={project.color} />
    </div>
  );
}

export default function ProjectsPanel() {
  const [open, setOpen] = useState(false);
  const topProjects = projects.slice(0, 3);

  return (
    <>
      <section className="hud-panel rounded-lg p-4">
        <PanelTitle title="Active Projects" value="Top 3" />
        <div className="relative z-10 space-y-3">
          {topProjects.map((project) => (
            <ProjectRow key={project.name} project={project} />
          ))}
          <button
            type="button"
            className="electron-no-drag mt-1 w-full rounded-md border border-[rgba(232,213,255,0.12)] bg-[rgba(255,255,255,0.035)] px-3 py-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[rgba(232,213,255,0.74)] transition hover:border-[rgba(255,122,24,0.32)]"
            onClick={() => setOpen(true)}
          >
            View all projects
          </button>
        </div>
      </section>

      <AnimatePresence>
        {open ? (
          <motion.div
            className="fixed inset-0 z-[70] grid place-items-center bg-[rgba(0,0,0,0.62)] p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <button className="absolute inset-0 cursor-default" type="button" onClick={() => setOpen(false)} aria-label="Close projects" />
            <motion.section
              className="hud-panel relative max-h-[82vh] w-full max-w-[520px] overflow-y-auto rounded-lg p-4 pr-3 friday-scrollbar"
              initial={{ opacity: 0, scale: 0.96, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 14 }}
            >
              <button
                type="button"
                className="electron-no-drag absolute right-3 top-3 z-20 grid size-9 place-items-center rounded-md border border-[rgba(232,213,255,0.14)] bg-[rgba(0,0,0,0.28)]"
                onClick={() => setOpen(false)}
                aria-label="Close projects"
              >
                <X size={16} />
              </button>
              <PanelTitle title="All Projects" value={`${projects.length} active`} />
              <div className="relative z-10 grid gap-4">
                {projects.map((project) => (
                  <ProjectRow key={project.name} project={project} />
                ))}
              </div>
            </motion.section>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
