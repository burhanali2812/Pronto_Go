import { lazy } from "react";

// React.lazy with a preload() hook, so links can start downloading a page before it is clicked.
export function lazyPage(loader) {
  let promise;
  const load = () => (promise ??= loader());
  const Component = lazy(load);
  Component.preload = load;
  return Component;
}
