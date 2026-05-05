```mermaid
classDiagram
    direction TB

    class ProductPassportCoreRegistry {
        +registerProduct(productId, uri, hash)
        +updateProductMetadata(productId, uri, hash)
        +addTraceRecord(productId, uri, hash)
        +updateProductStatus(productId, status)
        +verifyProduct(productId, passed, note, hash)
        +getProduct(productId)
        +exists(productId)
        +pause()
        +unpause()
    }

    class ProductPassportStorage {
        <<abstract>>
        +MANUFACTURER_ROLE
        +AUDITOR_ROLE
        +LOGISTICS_ROLE
        +RETAILER_ROLE
        -_products
        #_getProductOrRevert(productId)
        #_canWriteTrace(p, caller)
        #_canUpdateStatus(p, caller, target)
        #_validateStatusTransition(from, to)
    }

    class ProductPassportTypes {
        <<library>>
        Product
        ProductStatus
    }

    class AccessControl {
        <<OpenZeppelin>>
    }

    class Pausable {
        <<OpenZeppelin>>
    }

    class IProductPassportCoreRegistry {
        <<interface>>
        +exists(productId)
        +getProduct(productId)
        +getRoleProfile(account)
        +paused()
    }

    ProductPassportCoreRegistry --|> ProductPassportStorage
    ProductPassportStorage --|> AccessControl
    ProductPassportStorage --|> Pausable
    ProductPassportStorage ..> ProductPassportTypes
    ProductPassportCoreRegistry ..|> IProductPassportCoreRegistry
```
