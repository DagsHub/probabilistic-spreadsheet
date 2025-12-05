declare module 'jstat' {
  interface Distribution {
    sample(mean: number, stdev: number): number;
    pdf(x: number, mean: number, stdev: number): number;
    cdf(x: number, mean: number, stdev: number): number;
    inv(p: number, mean: number, stdev: number): number;
  }

  interface JStat {
    normal: Distribution;
    lognormal: Distribution;
  }

  const jStat: JStat;
  export default jStat;
}
