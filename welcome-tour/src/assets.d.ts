declare module '*.css' {
  const content: string;
  export default content;
}
declare module '*?raw' {
  const content: string;
  export default content;
}
declare module '*.png' {
  const dataUri: string;
  export default dataUri;
}
declare module '*.woff2' {
  const dataUri: string;
  export default dataUri;
}
