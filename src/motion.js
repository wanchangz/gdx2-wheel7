// All transforms are offsets from the rest pose in metres.
// The slider interpolates an illustration. No maintenance path is implied.
export function offset({ partId, side, angle }, k) {
  const axial = z => [0, 0, z * k];
  switch (partId) {
    case 'E16': return [0, 0, 0];
    case 'E17': return axial(side * .205);
    case 'E18':
    case 'E19':
    case 'E20':
    case 'E21': {
      const a = angle * Math.PI / 180;
      const r = (partId === 'E18' ? .090 : .192) * k;
      return [r * Math.cos(a), r * Math.sin(a), 0];
    }
    case 'E22': return axial(side * .270);
    case 'E23': return axial(.414);
    case 'E24': return axial(.535);
    case 'E25': return axial(-.440);
    case 'E26': return axial(-.578);
    case 'E27': return [0, .12 * k, -.805 * k];
    default: throw new Error('Unknown component ' + partId);
  }
}
