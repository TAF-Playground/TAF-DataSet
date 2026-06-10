import { OntologyEditor } from '@/components/editor/OntologyEditor';

export default async function OntologyEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OntologyEditor ontologyId={id} />;
}
