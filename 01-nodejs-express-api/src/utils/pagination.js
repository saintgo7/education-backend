const config = require('../config');

/**
 * Pagination utility for consistent pagination across the API
 */
class Pagination {
  /**
   * Parse pagination parameters from request query
   */
  static parseParams(query) {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(
      config.pagination.maxPageSize,
      Math.max(1, parseInt(query.limit, 10) || config.pagination.defaultPageSize),
    );
    const skip = (page - 1) * limit;

    return { page, limit, skip };
  }

  /**
   * Build pagination metadata
   */
  static buildMetadata(page, limit, totalDocuments) {
    const totalPages = Math.ceil(totalDocuments / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    return {
      currentPage: page,
      totalPages,
      pageSize: limit,
      totalDocuments,
      hasNextPage,
      hasPrevPage,
      nextPage: hasNextPage ? page + 1 : null,
      prevPage: hasPrevPage ? page - 1 : null,
    };
  }

  /**
   * Apply pagination to a Mongoose query
   */
  static async paginate(model, query = {}, options = {}) {
    const { page, limit, skip } = this.parseParams(options);

    const sort = options.sort || { createdAt: -1 };
    const select = options.select || '';
    const populate = options.populate || [];

    // Execute query with pagination
    let queryBuilder = model.find(query);

    if (select) {
      queryBuilder = queryBuilder.select(select);
    }

    if (populate.length > 0) {
      populate.forEach((pop) => {
        queryBuilder = queryBuilder.populate(pop);
      });
    }

    const [documents, totalDocuments] = await Promise.all([
      queryBuilder.sort(sort).skip(skip).limit(limit).exec(),
      model.countDocuments(query),
    ]);

    const pagination = this.buildMetadata(page, limit, totalDocuments);

    return {
      documents,
      pagination,
    };
  }
}

module.exports = Pagination;
