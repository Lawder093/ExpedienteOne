"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import styles from "./evaluation-pdf-preview.module.css";

/** Vista del archivo ya autorizado por la API; no crea una URL pública. */
function subscribeMobile(notify:()=>void){const query=window.matchMedia("(max-width: 600px)");query.addEventListener("change",notify);return()=>query.removeEventListener("change",notify);}
export function EvaluationPdfPreview({url,code,onClose}:{url:string;code:string;onClose:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null);
  const mobile=useSyncExternalStore(subscribeMobile,()=>window.matchMedia("(max-width: 600px)").matches,()=>false);
  useEffect(()=>{const dialog=ref.current;if(dialog&&!dialog.open)dialog.showModal();return()=>{if(dialog?.open)dialog.close();};},[]);
  return <dialog ref={ref} className={styles.dialog} aria-labelledby="evaluation-pdf-title" onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <header className={styles.header}><div><p>Microtalento · Reporte generado</p><h2 id="evaluation-pdf-title">PDF de {code}</h2></div><button type="button" onClick={onClose} autoFocus>Cerrar PDF</button></header>
    <nav className={styles.actions} aria-label="Acciones del reporte PDF"><a href={url} download={`microtalento-${code}.pdf`}>Descargar PDF</a><a href={url} target="_blank" rel="noopener noreferrer">Abrir PDF en otra pestaña</a></nav>
    <p className={styles.hint}>{mobile?"En teléfono, abre el PDF en otra pestaña para verlo a tamaño completo o guárdalo en tu dispositivo.":"Si tu navegador no muestra la vista integrada, abre el archivo en otra pestaña o descárgalo."}</p>
    {mobile?<div className={styles.mobileReady}><span>Reporte de evaluación</span><strong>Tu PDF está listo.</strong><p>Elige «Abrir PDF en otra pestaña» para consultarlo con el visor de tu navegador.</p></div>:<iframe className={styles.frame} src={url} title={`Reporte PDF generado · ${code}`} />}
  </dialog>;
}
