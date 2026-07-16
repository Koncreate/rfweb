/// <reference path="../../worker-configuration.d.ts" />

import { str, bool } from "../../src/utils/str";
import { getSessionUser } from "./helpers";

export async function handleInitialState(
  request: Request,
  env: Env,
): Promise<Response> {
  const user = await getSessionUser(request, env);

  const userName = str(user?.name, "Not set");
  const userEmail = str(user?.email, "");
  const userTier = str(user?.tier, "free");
  const userSubscriptionStatus = str(user?.subscriptionStatus, "none");
  const userPlanName = str(user?.planName, "");
  const activeSubscriptionStatus = user?.subscriptionStatus === "active" ? "active" : str(user?.subscriptionStatus, "none");
  const activeSubscriptionPlanName = user?.subscriptionStatus === "active" ? userPlanName : "";
  const hasActiveSubscription = bool(user?.subscriptionStatus === "active");

  const payload = JSON.stringify({
    user,
    userName,
    userEmail,
    userTier,
    userSubscriptionStatus,
    userPlanName,
    activeSubscriptionStatus,
    activeSubscriptionPlanName,
    hasActiveSubscription,
    loading: false,
    sessionChecked: true,
  });
  const sse = `event: datastar-patch-signals\ndata: signals ${payload}\n\n`;

  return new Response(sse, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
    },
  });
}

export async function handleIdentify(
  request: Request,
  env: Env,
): Promise<Response> {
  const user = await getSessionUser(request, env);
  if (!user) {
    return new Response("null", {
      headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
    });
  }
  return new Response(
    JSON.stringify({
      id: user.id,
      email: user.email,
      name: user.name,
      tier: user.tier,
      image: user.image ?? null,
    }),
    { headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" } },
  );
}
