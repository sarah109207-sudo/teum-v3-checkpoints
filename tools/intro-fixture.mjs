export async function markIntroSeen(page) {
  await page.addInitScript(() => localStorage.setItem('teum.intro-seen.v1', '1'));
}
