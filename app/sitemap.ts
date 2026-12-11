import type { MetadataRoute } from "next";
import { companyInfo } from "@/components/siteData";
import { products } from "@/lib/productData";
import { services } from "@/lib/serviceData";
import { industrialResources } from "@/lib/industrialResources";
import corte from "@/img/taller-nproyectos-457.webp";
import guillotina from "@/img/taller-nproyectos-454.webp";
import plegado from "@/img/taller-nproyectos-455.webp";
import soldadura from "@/img/taller-nproyectos-456.webp";

const workshopUrls = (photos: { src: string }[]) =>
  photos.map(({ src }) => new URL(src, companyInfo.website).href);

export default function sitemap(): MetadataRoute.Sitemap {
  const servicePages: MetadataRoute.Sitemap = services.map((service) => ({
    url: `${companyInfo.website}/servicios/${service.slug}`,
    ...(service.slug === "corte-plegado-planchas" && {
      images: workshopUrls([service.image, corte, guillotina]),
    }),
  }));
  const productPages: MetadataRoute.Sitemap = products.map((product) => ({
    url: `${companyInfo.website}/productos/${product.slug}`,
  }));
  const resourcePages: MetadataRoute.Sitemap = industrialResources.map((resource) => ({
    url: `${companyInfo.website}/recursos-industriales/${resource.slug}`,
    lastModified: new Date(`${resource.updatedAt}T12:00:00-03:00`),
  }));

  return [
    { url: companyInfo.website, images: workshopUrls([corte, guillotina, plegado, soldadura]) },
    { url: `${companyInfo.website}/productos` },
    ...productPages,
    { url: `${companyInfo.website}/maestranza-santiago` },
    { url: `${companyInfo.website}/privacidad` },
    { url: `${companyInfo.website}/recursos-industriales` },
    ...servicePages,
    ...resourcePages,
  ];
}
