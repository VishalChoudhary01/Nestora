import type { SVGProps } from "react";

type NestoraMarkProps = { compact?: boolean; className?: string };

export function NestoraMark({ compact = false, className = "" }: NestoraMarkProps) {
 return <span className={"brand-lockup"+(className?" "+className:"")} aria-label="Nestora">
  <svg className="brand-lockup__mark" viewBox="0 0 40 40" fill="none" aria-hidden="true">
   <rect x="1" y="1" width="38" height="38" rx="12" fill="currentColor" opacity=".11"/>
   <path d="M8.5 18.1 20 8.8l11.5 9.3" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/>
   <path d="M11.6 17.1v12.1c0 .8.6 1.4 1.4 1.4h14c.8 0 1.4-.6 1.4-1.4V17.1" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/>
   <path d="M16.2 30.5v-8.1h7.6v8.1" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>{!compact&&<span className="brand-lockup__word">Nestora</span>}
 </span>;
}
export function NestoraMarkIcon(props: SVGProps<SVGSVGElement>) {
 return <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" {...props}><rect x="1" y="1" width="38" height="38" rx="12" fill="currentColor" opacity=".11"/><path d="M8.5 18.1 20 8.8l11.5 9.3" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/><path d="M11.6 17.1v12.1c0 .8.6 1.4 1.4 1.4h14c.8 0 1.4-.6 1.4-1.4V17.1" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/><path d="M16.2 30.5v-8.1h7.6v8.1" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
