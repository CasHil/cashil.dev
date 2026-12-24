const literal = (text: string): string => text.replace(/[.+?^${}()|[\]\\]/g, String.raw`\$&`);

function patternOf(glob: string): RegExp {
  const anchored = glob.slice(0, -1).includes('/');
  const body = glob.replace(/^\//, '').split('**/').map((part) => part.split('*').map(literal).join('[^/]*')).join('(?:.*/)?');
  const inFolder = glob.endsWith('/*') ? '$' : '(?:/|$)';
  return new RegExp(`${anchored ? '^' : '(?:^|/)'}${body}${glob.endsWith('/') ? '' : inFolder}`);
}

export type Owned = (file: string) => boolean;

export function ownedIn(codeowners: string): Owned {
  const rules = codeowners.split('\n').map((line) => line.replace(/(^|\s)#.*/, '').trim()).filter(Boolean).map((line) => {
    const [glob = '', owner] = line.split(/\s+/);
    return { pattern: patternOf(glob), owned: owner !== undefined };
  });
  return (file) => rules.findLast(({ pattern }) => pattern.test(file))?.owned ?? false;
}
