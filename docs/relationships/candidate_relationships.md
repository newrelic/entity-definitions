# Candidate Relationships

Candidate Relationships serve as a valuable mechanism for creating complex connections between entities within 
and across different product verticals in the context of our Observability offering.

These relationships play a crucial role in enabling customers to quickly identify issues, resolve incidents, 
and correlate data across our various product offerings. 
While our current capabilities for creating relationships are powerful, they have some limitations, 
especially when dealing with entities where only limited data is available and the entity GUID cannot be determined 
directly from a single telemetry datapoint.

An illustrative example of these limitations is evident when relating AWS RDS databases. 
Establishing these relationships requires joining data from the Infrastructure agent, which connects to AWS and retrieves information about provisioned databases, 
with data from the New Relic agent, which identifies applications connected to databases using their connection URIs. 
By combining data from both agents, candidate relationships are formed, including the association between an APM application and a database. 

In the [relationship synthesis](relationship_synthesis.md), the candidate is combined with the relationship synthesis rules. 
This integration significantly enhances the Observability experience for our users, offering a more comprehensive understanding of the interconnected entities.

In the next section, we explain the steps needed to define a new Candidate Relationship.

> [!WARNING]
> The candidate definition schema has changed from using `tags` to using `attributes`. 
> Lookups must define `attributes` with `attributeKeys` instead of `tags` with `tagKeys`, 
> and tag keys must be prefixed with `tags.` (for example, `tagKeys: ["aws.bucketName"]` becomes `attributeKeys: ["tags.aws.bucketName"]`). 
> The `tags` format has been removed. See [Attributes](#attributes).

# How to create a new Candidate Relationship

To create a new candidate relationship, follow these steps:

1. Create a `<candidate-type>.yml` file under the `relationships/candidates` directory.
   1. In this directory, you'll find all existing candidates, so it's also an excellent source of inspiration for crafting new ones.
2. Using the current definition of `AWSS3BUCKET` as an example, the `candidate-type` should match the
filename (`AWSS3BUCKET.yml`) and the category, which is `AWSS3BUCKET`.
   1. A recommended practice is to use the entity type as the candidate type where possible.

Example:

```yaml
category: AWSS3BUCKET
```

3. Define one or more `lookups` for the candidate. 
   1. These are rules that specify the `entityTypes` related to the `category`. 
   They allow you to target entities of specific types during the lookup process. 
   2. For instance, if you have an entity type called `INFRA-HOST`, and you define a lookup for it, 
   the relationship synthesis process will inspect only entities of type `INFRA-HOST` to find potential matches for the candidate relationship. 
   This focused approach enhances the precision and efficiency of the relationship synthesis.

Example:

```yaml
category: AWSS3BUCKET
lookups:
  - entityTypes:
    attributes:
    onMatch:
    onMiss:
```

4. Fill in the required fields for each lookup. For the `AWSS3BUCKET` example, the fields are `entityTypes`, `attributes`, `onMatch` and `onMiss`.

Example:

```yaml
category: AWSS3BUCKET
lookups:
   - entityTypes:
        - INFRA-AWSS3BUCKET
     attributes:
        matchingMode: ANY
        predicates:
           - attributeKeys: ["tags.aws.bucketName", "tags.aws.s3.BucketName"]
             field: bucketName
     onMatch:
        onMultipleMatches: RELATE_ALL
     onMiss:
        action: CREATE_UNINSTRUMENTED
        uninstrumented:
           type: AWSS3BUCKET
```

The [next section](#how-to-configure-a-new-candidate-relationship) provides detailed explanations of the configurable elements for a candidate relationship definition.

5. Create a new pull request and make sure all the automatic validations are successfully executed.

6. Wait for our team to review the pull request and iterate on the feedback.

7. Once approved, merged to the main branch and a new release is issued, it is available for you to use.

8. Ensure you also have a matching [relationship synthesis rule](relationship_synthesis.md) that [utilizes](relationship_synthesis.md#lookupguid) the provided candidate.

9. Enjoy your new candidate relationship! :tada:

# How to configure a new Candidate Relationship

The following table lists the available fields for configuring a new candidate relationship and specifies if they are mandatory or not.

| **Name**   | **Type** | **Required** | **Description**                                                           |
|------------|----------|--------------|---------------------------------------------------------------------------|
| category   | String   | Yes          | Represents the generic concept of the entity category.                    |
| lookups    | List     | Yes          | Provides a list of rules for the defined category.                        |
| attributes | Composed | Yes          | Specifies which of the entity attribute keys must match the input fields. |
| onMatch    | Composed | Yes          | Specifies actions to be executed in case the rule finds a match.          |
| onMiss     | Composed | Yes          | Specifies actions to be executed in case the rule finds a miss.           |

## Category

The category represents the generic concept of the entity. It is usually more generic than the `entityType`, 
as it can encompass multiple types. Think of it as a generic interface.

The category is also used as the uninstrumented type when creating a new entity.

## Lookups

Lookups define the rules for the category and specify the entity types related to it. 
These rules are used during the lookup process to inspect only entities on the specified entity types, 
allowing for a targeted search for a specific entity type.

## Attributes

Attributes define which entity attribute keys must match the input fields. It is possible to define different matching modes.

`attributeKeys` reference entity attributes by their key (for example `url`). 
Tags are also entity attributes. To match on a tag, prefix its key with `tags.` (for example `tags.aws.bucketName`). See [Matching on tags](#matching-on-tags).

The `attributes` field is a composed object with the following subfields:

| **Name**     | **Type** | **Required** | **Description**                                                                   |
|--------------|----------|--------------|-----------------------------------------------------------------------------------|
| matchingMode | String   | Yes          | Defines the matching behavior for the specified predicates.                       |
| predicates   | Composed | Yes          | Defines the `attributeKeys` from the entities to match with the `field` value.    |

### (Attributes) Matching mode

* ***ANY***: All entities that match at least one of the defined `predicates` will be considered for a relationship.
* ***ALL***: Entities must match all the specified `predicates` to be considered for a relationship.
* ***FIRST***: The first group of entities that match the top-most `predicate` will be considered for a relationship.

Lookups search the entities of all the accounts in the organization, not only the account of the data.

With `FIRST`, the highest-priority predicate that finds entities decides the result. If it finds more than one entity, all of them are discarded and no relationship is created.
This occurs before `onMultipleMatches` is used, so `RELATE_ALL` does not help. For example, if the same device exists in several accounts of the organization, `FIRST` discards it.
In that case, use `ANY`, or add a stricter predicate at the top.

Example:
```yaml
     attributes:
        matchingMode: ANY
        predicates:
           - attributeKeys: ["url", "repositoryUrl"]
             field: repoUrl
```

In this case, entities with the attribute keys `url` or `repositoryUrl` will be matched (using their values) 
with data from the `repoUrl` field.

### Matching on tags

To match on an entity tag, prefix the tag key with `tags.` in `attributeKeys`. 
For example, the tag `aws.bucketName` is referenced as `tags.aws.bucketName`:

```yaml
     attributes:
        matchingMode: ANY
        predicates:
           - attributeKeys: ["tags.aws.bucketName", "tags.aws.s3.BucketName"]
             field: bucketName
```

In this case, entities with the tag keys `aws.bucketName` or `aws.s3.BucketName` will be matched (using their tag values) 
with data from the `bucketName` field.

The keys in one `attributeKeys` list are always alternatives (OR), in every matching mode. The target entity needs only one of them.
With `matchingMode: ALL`, each predicate must match (AND between predicates), but inside a predicate one key is enough:

```yaml
     attributes:
        matchingMode: ALL
        predicates:
           - attributeKeys: ["tags.aws.clusterName", "tags.aws.kafka.ClusterName"]
             field: clusterName
           - attributeKeys: ["tags.aws.topic", "tags.aws.kafka.Topic"]
             field: topic
```

Here the entity must match `clusterName` (with one of its 2 keys) and `topic` (with one of its 2 keys).

#### New tag keys need a re-index

Entities must be re-indexed to match new conditions that specify a new set of tags.
If you add a candidate file, or you add tag keys to `attributeKeys`, existing entities match only after they are indexed again.

#### Case sensitivity for tags

Our processing system is case-insensitive when it comes to tags. This means that `aws.bucketName` and `aws.bucketname` are treated as identical during processing. Therefore, it is unnecessary to provide both versions of these tags in your configuration.

#### Tags with more than one value

A tag key can have more than one value. Each value is stored for matching. Thus, an entity matches when any one of its values is equal to the field value.

## onMatch

The `onMatch` section controls the behavior after matching entities. The `onMultipleMatches` field specifies how to handle multiple matches:

* ***RELATE_ALL***: Relates the known GUID with all the matched entities.
* ***DISCARD_ALL***: Assumes a conflict and discards all matches.

Example:
```yaml
    onMatch:
     onMultipleMatches: RELATE_ALL
```

If any lookup of the category has `DISCARD_ALL`, multiple matches are discarded for all the lookups of that category.

## onMiss

If the system fails to match with any entity, an uninstrumented entity could be created.

The uninstrumented entity indicates that additional instrumentation can be configured to gain more visibility.

There are two options for handling `onMiss`:

* **NO_OP**: Discards misses instead of generating an uninstrumented entity.
* **CREATE_UNINSTRUMENTED**: Generates an uninstrumented entity.
When using `CREATE_UNINSTRUMENTED`, you need to provide the type used for the created entities.

Example:
```yaml
    onMiss:
      action: CREATE_UNINSTRUMENTED
      uninstrumented:
        type: AWSS3BUCKET # The final domain-type will be UNINSTRUMENTED-AWSS3BUCKET
```

### NO_OP has priority

If a category has more than one lookup and **any** lookup has `NO_OP`, misses are discarded for the whole category. No uninstrumented entity is created, also when other lookups have `CREATE_UNINSTRUMENTED`.
To get uninstrumented entities, move the `NO_OP` lookup to its own category.

### Uninstrumented entity name

The name of an uninstrumented entity comes from the candidate field values. It is in lowercase. You cannot set a custom name.

* With `matchingMode: ALL`, the name is the values of all the predicate fields, in the order of the predicates, joined with `/`. If one of the fields is missing, no uninstrumented entity is created.
* With the other modes, the name is the first field value that is not empty, in the order of the predicates.

The name is also used to build the identifier of the uninstrumented entity. Thus, the same values always give the same uninstrumented entity.

## Deduplication

The same candidate (the same category, field values, relationship type and known GUID) is processed only once in about 5 minutes. Copies that arrive in that period are dropped.

## Why is my candidate relationship missing?

Do these checks in this order:

1. **Are the files deployed?** Check that the candidate file and the relationship synthesis rule are in production, not only in a `.stg.yml` file. See [Deploying to Staging](../../README.md#deploying-to-staging).
2. **Does the rule match your data?** Check the origin, the conditions and the `lookupGuid` fields of the [relationship synthesis rule](relationship_synthesis.md#lookupguid). See [Find the origin of your data](relationship_synthesis.md#find-the-origin-of-your-data).
3. **Is the target entity type in a lookup?** The type must be in the `entityTypes` of a lookup of the category.
4. **Does the target entity have the value?** The entity must have one of the `attributeKeys` with a value equal to the field value. For tags, any one value of the tag can match.
5. **Was the target entity indexed after your change?** See [New tag keys need a re-index](#new-tag-keys-need-a-re-index).
6. **Was the match discarded?** Lookups search the whole organization. More than one match is discarded with `FIRST` or `DISCARD_ALL`. See [Matching mode](#attributes-matching-mode) and [onMatch](#onmatch).
7. **Was an uninstrumented entity created instead?** Then the lookup found no entity. If no uninstrumented entity is created on a miss, look for a `NO_OP` lookup in the category. See [NO_OP has priority](#no_op-has-priority).

If the relationship is still missing, open an issue in this repository. Include the candidate category, the rule name, the environment (staging or production) and the field values (remove private data).
