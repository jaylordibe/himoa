// Where things sit inside the review container. One definition, used by the
// preparation step that writes the manifest and the step that mounts it.

export const CONTAINER_ROOT = '/himoa';
export const CONTAINER_PLUGIN = '/himoa/plugin';
export const CONTAINER_INPUT_DIR = '/himoa/input';
export const CONTAINER_MANIFEST = '/himoa/input/manifest.json';

export const CONTAINER_INPUT = {
  tree: '/himoa/input/tree',
  diff: '/himoa/input/diff.patch',
  changedPaths: '/himoa/input/changed-paths.json',
  declarations: '/himoa/input/declarations',
  previousFindings: '/himoa/input/previous-findings.json',
};
