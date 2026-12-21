export async function shareGame(url: string, browser: Navigator = navigator) {
  const data = {
    title: "Christmas Clicker",
    text: "Grow your own Christmas tree in Christmas Clicker!",
    url,
  };
  try {
    if (browser.share && (!browser.canShare || browser.canShare(data))) {
      await browser.share(data);
      return "shared";
    }
  } catch (error) {
    // Closing the share sheet should never overwrite the player's clipboard.
    if (error instanceof DOMException && error.name === "AbortError")
      return "cancelled";
  }
  try {
    await browser.clipboard.writeText(url);
    return "copied";
  } catch {
    return "manual";
  }
}
