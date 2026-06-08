import type { FridayAction } from "@/lib/actions/action-router";

export interface FridayActionResult {
  message: string;
  success: boolean;
}

function openWebTarget(url: string) {
  const target = window.open(url, "_blank");

  if (target) {
    target.opener = null;
  }

  return Boolean(target);
}

export function hasDesktopActionBridge() {
  return typeof window !== "undefined" && Boolean(window.fridayDesktop?.executeAction);
}

export async function executeFridayAction(action: FridayAction): Promise<FridayActionResult> {
  console.info("[FRIDAY ACTION]", {
    action,
    status: "request_sent",
  });

  if (action.kind === "showProjects") {
    return { message: action.label, success: true };
  }

  if (window.fridayDesktop?.executeAction) {
    const result = await window.fridayDesktop.executeAction(action);

    console[result.success ? "info" : "error"]("[FRIDAY ACTION]", {
      action,
      result,
      status: result.success ? "response_received" : "error",
    });

    return result;
  }

  if ((action.kind === "openWebsite" || action.kind === "searchGoogle") && action.url) {
    const opened = openWebTarget(action.url);

    const result = {
      message: opened
        ? `${action.label} opened.`
        : `Popup blocking prevented ${action.label} from opening.`,
      success: opened,
    };

    console[opened ? "info" : "error"]("[FRIDAY ACTION]", {
      action,
      result,
      status: opened ? "response_received" : "error",
    });

    return result;
  }
  const result = {
    message: `${action.label} requires the FRIDAY desktop app.`,
    success: false,
  };

  console.error("[FRIDAY ACTION]", {
    action,
    result,
    status: "error",
  });

  return result;
}
