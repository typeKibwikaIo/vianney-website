const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** Fades out the loading screen from index.html once its logo has finished building. */
export async function hideSplash() {
  const el = document.getElementById('splash');
  if (!el) return;
  if (window.location.pathname.startsWith('/admin')) { el.remove(); return; }
  const built = Promise.allSettled((el.getAnimations?.({ subtree: true }) || []).map((a) => a.finished));
  await Promise.race([built.then(() => wait(350)), wait(4000)]); // never keep visitors waiting longer than 4s
  el.classList.add('is-done');
  await wait(500);
  el.remove();
}
