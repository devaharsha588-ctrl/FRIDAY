"use client";

import { CornerDownRight, Power, Send } from "lucide-react";
import { useFridayStore } from "@/store/friday-store";

export default function CommandDock() {
  const commandInput = useFridayStore((state) => state.commandInput);
  const setCommandInput = useFridayStore((state) => state.setCommandInput);
  const processUserCommand = useFridayStore((state) => state.processUserCommand);
  const activateFriday = useFridayStore((state) => state.activateFriday);

  return (
    <form
      className="hud-panel command-dock relative flex h-[68px] w-full items-center gap-3 rounded-lg p-3"
      onSubmit={(event) => {
        event.preventDefault();
        void processUserCommand(commandInput);
      }}
    >
      <button
        type="button"
        className="metal-button electron-no-drag grid size-11 shrink-0 place-items-center rounded-md"
        onClick={() => activateFriday({ greet: true })}
        title="Activate FRIDAY"
      >
        <Power size={18} />
      </button>
      <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-[rgba(232,213,255,0.14)] bg-[rgba(0,0,0,0.22)] px-3 shadow-[inset_0_1px_14px_rgba(0,0,0,0.28)]">
        <CornerDownRight size={16} className="shrink-0 text-[#ff7a18]" />
        <input
          value={commandInput}
          onChange={(event) => setCommandInput(event.target.value)}
          className="h-11 min-w-0 flex-1 bg-transparent text-sm font-semibold tracking-[0.04em] text-[#f7eaff] outline-none placeholder:text-[rgba(232,213,255,0.4)]"
          placeholder="FRIDAY command input"
        />
      </div>
      <button
        type="submit"
        className="metal-button electron-no-drag inline-flex h-11 shrink-0 items-center gap-2 rounded-md px-4 text-xs font-bold uppercase tracking-[0.16em]"
        title="Transmit command"
      >
        <Send size={15} />
        <span className="hidden sm:inline">Send</span>
      </button>
    </form>
  );
}
