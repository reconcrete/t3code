import { T, useGT } from "gt-react";
import { LayersIcon, Settings2Icon } from "lucide-react";

import type { SidebarView } from "../../sidebarViews";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "../ui/menu";
import { SidebarHeaderIconButton } from "./SidebarThreadHeader";

const ALL_THREADS_VALUE = "__all__";

export function SidebarViewPicker(props: {
  readonly views: ReadonlyArray<SidebarView>;
  readonly activeView: SidebarView | null;
  readonly onSelect: (viewId: string | null) => void;
  readonly onEditViews: () => void;
}) {
  const { views, activeView, onSelect, onEditViews } = props;
  const gt = useGT();
  const untitled = gt`Untitled view`;
  return (
    <Menu>
      <MenuTrigger
        render={
          <SidebarHeaderIconButton
            label={activeView ? gt`View: ${{ view: activeView.name || untitled }}` : gt`Views`}
          />
        }
      >
        <LayersIcon />
      </MenuTrigger>
      <MenuPopup align="start" className="min-w-48">
        <MenuRadioGroup
          value={activeView?.id ?? ALL_THREADS_VALUE}
          onValueChange={(value) =>
            onSelect(value === ALL_THREADS_VALUE ? null : (value as string))
          }
        >
          <MenuRadioItem value={ALL_THREADS_VALUE} closeOnClick>
            <T>All threads</T>
          </MenuRadioItem>
          {views.map((view) => (
            <MenuRadioItem key={view.id} value={view.id} closeOnClick>
              <span className="min-w-0 truncate">{view.name || untitled}</span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuItem onClick={onEditViews}>
          <Settings2Icon />
          <T>Edit views…</T>
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}
