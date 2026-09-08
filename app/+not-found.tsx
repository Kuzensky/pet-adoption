import { Page, Empty, Button } from '../src/components/ui';
export default function NotFound() {
  return (
    <Page>
      <Empty
        title="This path leads somewhere else."
        body="We couldn’t find that page. Let’s get you back to the pets."
      >
        <Button href="/pets">Find a pet</Button>
      </Empty>
    </Page>
  );
}
