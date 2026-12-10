import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const perspectivaSchema = z.object({
  rolIso: z.string(),
  rolMef: z.string(),
  objetivo: z.string(),
  acciones: z.array(z.string()),
  documentos: z.array(z.string()),
  riesgos: z.array(z.string()),
});

const teoria = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "./src/content/teoria" }),
  schema: z.object({
    actividad: z.string(),
    titulo: z.string(),
    resumen: z.string(),
    clase: z.enum(["NORMATIVO", "DIDACTICO", "PROPUESTA"]),
    actor: z.object({
      iso: z.string(),
      mef: z.string(),
    }),
    estadoCde: z.object({
      nombre: z.string(),
      detalle: z.string(),
    }),
    documentos: z.array(
      z.object({
        codigo: z.string(),
        nombreIso: z.string(),
        nombreMef: z.string().optional(),
        descripcion: z.string(),
        clase: z.enum(["NORMATIVO", "DIDACTICO", "PROPUESTA"]),
      }),
    ),
    perspectivas: z.object({
      entidad: perspectivaSchema,
      proveedor: perspectivaSchema,
    }),
    fuentes: z.array(
      z.object({
        titulo: z.string(),
        emisor: z.string(),
        url: z.string().url(),
        nota: z.string(),
        fechaConsulta: z.string(),
      }),
    ),
  }),
});

export const collections = { teoria };
