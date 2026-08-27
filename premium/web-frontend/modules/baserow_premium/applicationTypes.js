import { defineAsyncComponent } from 'vue'
import { DatabaseApplicationType } from '@baserow/modules/database/applicationTypes'
const GridViewRowExpandButtonWithCommentCount = defineAsyncComponent(() => import('@baserow_premium/components/row_comments/GridViewRowExpandButtonWithCommentCount'))

export class PremiumDatabaseApplicationType extends DatabaseApplicationType {
  getRowExpandButtonComponent() {
    return GridViewRowExpandButtonWithCommentCount
  }
}
